require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const ACCESS_TOKEN = process.env.META_ADS_ACCESS_TOKEN;
if (!ACCESS_TOKEN) {
  console.error('WARNING: META_ADS_ACCESS_TOKEN is not set in .env -- Meta API endpoints will fail');
}
const API_VERSION = process.env.META_GRAPH_API_VERSION || 'v22.0';
const BASE_URL = `https://graph.facebook.com/${API_VERSION}`;

// Client ad account mapping with rubric thresholds and LTV adjustments
// ltvModel: how to adjust raw Meta ROAS to account for offline/subscription value
//   - 'raw': no adjustment (Meta pixel revenue is accurate)
//   - 'subscription': subscription LTV model -- each purchase carries incremental future value
//     subLTV: total subscription LTV per new customer
//     subIncrement: incremental value beyond first purchase (months 2-4+)
//   - 'multiplier': simple multiplier on raw ROAS (for accounts where we know the historical ratio)
const CLIENT_ACCOUNTS = {
  'truniagen': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'TruNiagen',
    rubric: { healthy: 1.5, caution: 1.2, floor: 1.2 },
    ltvModel: 'subscription',
    subLTV: 300,           // Each new subscriber worth $300 floor
    subIncrement: 210,     // $210 incremental from months 2-4
  },
  'bella-luna': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'Bella Luna',
    rubric: { healthy: 10, caution: 5, floor: 5 },
    ltvModel: 'raw',
  },
  'bowling': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'Bowling.com',
    rubric: { healthy: 15, caution: 12, floor: 12 },
    ltvModel: 'raw',
  },
  'ggb': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'GGB',
    rubric: { healthy: 4, caution: 2, floor: 2 },
    ltvModel: 'raw',
  },
  'haba': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'HABA',
    rubric: { healthy: 4, caution: 2, floor: 2 },
    ltvModel: 'raw',
  },
  'tbe': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'TBE',
    rubric: { healthy: 3, caution: 2, floor: 2 },
    ltvModel: 'raw',
  },
  'studio-cycles': {
    id: 'act_EXAMPLE_ACCOUNT_ID',
    name: 'Studio Cycles',
    rubric: { healthy: 3, caution: 2, floor: 2 },
    ltvModel: 'raw',
  },
};

// Simple in-memory cache (5 min TTL)
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() });
}

// Fetch from Meta Graph API
async function metaFetch(endpoint, params = {}) {
  if (!ACCESS_TOKEN) throw new Error('META_ADS_ACCESS_TOKEN is not configured');

  const url = new URL(`${BASE_URL}/${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Meta API ${res.status}: ${JSON.stringify(err.error || err)}`);
  }
  return res.json();
}

// Format date as YYYY-MM-DD in local time (not UTC)
function fmtDate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Get date ranges for all time windows
function getDateRanges() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
  };

  // Month-to-date
  const mtdStart = new Date(today.getFullYear(), today.getMonth(), 1);

  // Quarter start
  const qMonth = Math.floor(today.getMonth() / 3) * 3;
  const qtdStart = new Date(today.getFullYear(), qMonth, 1);

  // Year-to-date
  const ytdStart = new Date(today.getFullYear(), 0, 1);

  // Yesterday (last complete day)
  const yesterday = daysAgo(1);

  // Guard boundary days: if start >= yesterday (e.g., first day of month), use today as until
  const untilDate = fmtDate(yesterday);
  const safeRange = (start) => ({
    since: fmtDate(start),
    until: start >= yesterday ? fmtDate(today) : untilDate
  });

  return {
    '1d':  { since: fmtDate(yesterday), until: fmtDate(yesterday) },
    '3d':  { since: fmtDate(daysAgo(3)),  until: untilDate },
    '7d':  { since: fmtDate(daysAgo(7)),  until: untilDate },
    '30d': { since: fmtDate(daysAgo(30)), until: untilDate },
    'mtd': safeRange(mtdStart),
    'qtd': safeRange(qtdStart),
    'ytd': safeRange(ytdStart),
  };
}

// Valid Meta attribution windows (7d_click_1d_view is Meta's default -- don't pass it explicitly)
const ATTRIBUTION_WINDOWS = ['1d_click', '7d_click', '28d_click', '1d_view'];
const DEFAULT_ATTRIBUTION = '7d_click_1d_view'; // Meta default, no param needed

// Pull account insights for a time range
async function getAccountInsights(accountId, since, until, attribution) {
  const attrWindow = ATTRIBUTION_WINDOWS.includes(attribution) ? attribution : null;
  const cacheKey = `insights:${accountId}:${since}:${until}:${attrWindow||'default'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const params = {
    fields: 'spend,impressions,clicks,cpc,cpm,ctr,reach,frequency,actions,action_values,cost_per_action_type',
    time_range: JSON.stringify({ since, until }),
    level: 'account',
  };
  if (attrWindow) {
    params.action_attribution_windows = JSON.stringify([attrWindow]);
  }

  const data = await metaFetch(`${accountId}/insights`, params);

  // When a specific attribution window is requested, Meta returns the window-specific
  // value in a key like "1d_click" or "1d_view" on each action object, NOT in "value".
  // "value" always shows the default (7d_click + 1d_view) regardless.
  const result = parseInsights(data.data?.[0] || {}, attrWindow);
  setCache(cacheKey, result);
  return result;
}

// Pull daily breakdown for charts
async function getDailyInsights(accountId, days = 30, attribution = null) {
  const attrWindow = ATTRIBUTION_WINDOWS.includes(attribution) ? attribution : null;
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const since = new Date(yesterday);
  since.setDate(since.getDate() - (days - 1)); // -29 for 30 days inclusive of yesterday

  const cacheKey = `daily:${accountId}:${days}:${attrWindow||'default'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const params = {
    fields: 'spend,impressions,clicks,reach,frequency,actions,action_values,date_start',
    time_range: JSON.stringify({ since: fmtDate(since), until: fmtDate(yesterday) }),
    time_increment: 1,
    level: 'account',
  };
  if (attrWindow) {
    params.action_attribution_windows = JSON.stringify([attrWindow]);
  }

  const data = await metaFetch(`${accountId}/insights`, params);

  const result = (data.data || []).map(day => ({
    date: day.date_start,
    ...parseInsights(day, attrWindow)
  }));

  setCache(cacheKey, result);
  return result;
}

// Parse Meta insights response into clean metrics
// attrWindow: when a specific attribution window is requested (e.g. '1d_click'),
// Meta returns the window-specific value in a key like action["1d_click"] instead of action["value"].
// "value" always shows the default (7d_click + 1d_view) regardless of what you request.
function parseInsights(raw, attrWindow) {
  if (!raw || Object.keys(raw).length === 0) {
    return { spend: 0, impressions: 0, clicks: 0, cpc: 0, cpm: 0, ctr: 0, purchases: 0, revenue: 0, roas: 0, cpa: 0, leads: 0, reach: 0, frequency: 0 };
  }

  const spend = parseFloat(raw.spend || 0);
  const impressions = parseInt(raw.impressions || 0);
  const clicks = parseInt(raw.clicks || 0);
  const cpc = parseFloat(raw.cpc || 0);
  const cpm = parseFloat(raw.cpm || 0);
  const ctr = parseFloat(raw.ctr || 0);
  const reach = parseInt(raw.reach || 0);
  const frequency = parseFloat(raw.frequency || 0);

  // Helper: read the right value from an action object based on attribution window
  const getActionValue = (action) => {
    if (!action) return 0;
    // If a specific attribution window was requested, read from that key
    if (attrWindow && action[attrWindow] != null) {
      return parseFloat(action[attrWindow]);
    }
    // Otherwise use default "value" (7d_click + 1d_view combined)
    return parseFloat(action.value || 0);
  };

  // Extract purchases and revenue from actions
  let purchases = 0;
  let revenue = 0;
  let leads = 0;
  let cpa = 0;

  if (raw.actions) {
    const purchaseAction = raw.actions.find(a => a.action_type === 'purchase' || a.action_type === 'omni_purchase');
    const leadAction = raw.actions.find(a => a.action_type === 'lead' || a.action_type === 'omni_complete_registration');
    if (purchaseAction) purchases = Math.round(getActionValue(purchaseAction));
    if (leadAction) leads = Math.round(getActionValue(leadAction));
  }

  if (raw.action_values) {
    const revenueAction = raw.action_values.find(a => a.action_type === 'purchase' || a.action_type === 'omni_purchase');
    if (revenueAction) revenue = getActionValue(revenueAction);
  }

  if (spend > 0 && purchases > 0) cpa = spend / purchases;
  const roas = spend > 0 ? revenue / spend : 0;

  return { spend, impressions, clicks, cpc, cpm, ctr, purchases, revenue, roas, cpa, leads, reach, frequency };
}

// Apply LTV adjustment to raw metrics based on client model
function applyLTV(metrics, account) {
  if (!account || account.ltvModel === 'raw' || !metrics || metrics.spend === 0) {
    return { ...metrics, adjRevenue: metrics.revenue, adjRoas: metrics.roas };
  }

  if (account.ltvModel === 'subscription') {
    // Each purchase event carries incremental subscription value
    // adjRevenue = pixelRevenue + (purchases * subIncrement)
    const adjRevenue = metrics.revenue + (metrics.purchases * (account.subIncrement || 0));
    const adjRoas = metrics.spend > 0 ? adjRevenue / metrics.spend : 0;
    return { ...metrics, adjRevenue, adjRoas };
  }

  if (account.ltvModel === 'multiplier' && account.ltvMultiplier) {
    const adjRevenue = metrics.revenue * account.ltvMultiplier;
    const adjRoas = metrics.spend > 0 ? adjRevenue / metrics.spend : 0;
    return { ...metrics, adjRevenue, adjRoas };
  }

  return { ...metrics, adjRevenue: metrics.revenue, adjRoas: metrics.roas };
}

// Compute how many days of daily data to fetch based on active ranges
function computeDailyDays(ranges, customSince) {
  const now = new Date();
  // Start with enough for YTD (longest standard range)
  const ytdStart = new Date(ranges['ytd'].since);
  let days = Math.ceil((now - ytdStart) / (1000 * 60 * 60 * 24)) + 1;
  // If custom range goes further back, extend
  if (customSince) {
    const customDays = Math.ceil((now - new Date(customSince)) / (1000 * 60 * 60 * 24)) + 1;
    days = Math.max(days, customDays);
  }
  // Minimum 30, cap at 365 to avoid massive API calls
  return Math.min(Math.max(days, 30), 365);
}

// Get full performance dashboard data for a client
async function getClientPerformance(clientSlug, { attribution, customSince, customUntil } = {}) {
  const account = CLIENT_ACCOUNTS[clientSlug];
  if (!account) return null;

  const ranges = getDateRanges();
  const attr = attribution || null;
  const cacheKey = `perf:${clientSlug}:${attr||'default'}:${customSince||''}:${customUntil||''}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    // Fetch all time windows + daily breakdown in parallel
    const fetches = [
      getAccountInsights(account.id, ranges['1d'].since, ranges['1d'].until, attr),
      getAccountInsights(account.id, ranges['3d'].since, ranges['3d'].until, attr),
      getAccountInsights(account.id, ranges['7d'].since, ranges['7d'].until, attr),
      getAccountInsights(account.id, ranges['30d'].since, ranges['30d'].until, attr),
      getAccountInsights(account.id, ranges['mtd'].since, ranges['mtd'].until, attr),
      getAccountInsights(account.id, ranges['qtd'].since, ranges['qtd'].until, attr),
      getAccountInsights(account.id, ranges['ytd'].since, ranges['ytd'].until, attr),
      getDailyInsights(account.id, computeDailyDays(ranges, customSince), attr),
    ];

    // Add custom range if provided
    if (customSince && customUntil) {
      fetches.push(getAccountInsights(account.id, customSince, customUntil, attr));
    }

    const results = await Promise.all(fetches);
    const [d1, d3, d7, d30, mtd, qtd, ytd, daily] = results;

    // Apply LTV adjustment to all ranges and daily data
    const ltv = (m) => applyLTV(m, account);
    const rangesObj = { '1d': ltv(d1), '3d': ltv(d3), '7d': ltv(d7), '30d': ltv(d30), 'mtd': ltv(mtd), 'qtd': ltv(qtd), 'ytd': ltv(ytd) };

    // Include custom range if fetched
    if (customSince && customUntil && results[8]) {
      rangesObj['custom'] = ltv(results[8]);
    }

    const result = {
      client: clientSlug,
      name: account.name,
      accountId: account.id,
      rubric: account.rubric,
      ltvModel: account.ltvModel || 'raw',
      attribution: attr || DEFAULT_ATTRIBUTION,
      ranges: rangesObj,
      daily: daily.map(d => ltv(d)),
      customRange: customSince && customUntil ? { since: customSince, until: customUntil } : null,
      fetchedAt: new Date().toISOString()
    };

    setCache(cacheKey, result);
    return result;
  } catch (err) {
    console.error(`Meta API error for ${clientSlug}:`, err.message);
    return { client: clientSlug, name: account.name, error: err.message };
  }
}

// Get quick overview for all clients (just MTD) -- parallelized
async function getAllClientsOverview() {
  const cacheKey = 'overview:all';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const ranges = getDateRanges();
  const results = await Promise.all(
    Object.entries(CLIENT_ACCOUNTS).map(async ([slug, account]) => {
      try {
        const rawMtd = await getAccountInsights(account.id, ranges['mtd'].since, ranges['mtd'].until);
        const mtd = applyLTV(rawMtd, account);
        return { slug, name: account.name, rubric: account.rubric, ltvModel: account.ltvModel || 'raw', mtd };
      } catch (err) {
        return { slug, name: account.name, rubric: account.rubric, mtd: null, error: err.message };
      }
    })
  );

  setCache(cacheKey, results);
  return results;
}

// Get campaign-level breakdown for a client (last 7 days)
async function getCampaignBreakdown(clientSlug) {
  const account = CLIENT_ACCOUNTS[clientSlug];
  if (!account) return null;

  const cacheKey = `campaigns:${clientSlug}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const since = new Date(yesterday);
  since.setDate(since.getDate() - 6); // 7 days

  try {
    // Paginate through all campaign results
    let allRows = [];
    let url = `${account.id}/insights`;
    let params = {
      fields: 'campaign_name,campaign_id,spend,impressions,clicks,reach,frequency,actions,action_values',
      time_range: JSON.stringify({ since: fmtDate(since), until: fmtDate(yesterday) }),
      level: 'campaign',
      limit: 500,
    };

    const data = await metaFetch(url, params);
    allRows = allRows.concat(data.data || []);

    // Follow pagination if more results exist
    let paging = data.paging;
    while (paging && paging.next) {
      try {
        const resp = await fetch(paging.next, {
          headers: { Authorization: `Bearer ${ACCESS_TOKEN}` }
        });
        const nextData = await resp.json();
        allRows = allRows.concat(nextData.data || []);
        paging = nextData.paging;
      } catch {
        break;
      }
    }

    const campaigns = allRows.map(row => {
      const metrics = parseInsights(row);
      return {
        name: row.campaign_name,
        id: row.campaign_id,
        ...applyLTV(metrics, account),
      };
    });

    // Sort by spend descending
    campaigns.sort((a, b) => b.spend - a.spend);
    setCache(cacheKey, campaigns);
    return campaigns;
  } catch (err) {
    console.error(`Campaign breakdown error for ${clientSlug}:`, err.message);
    return [];
  }
}

// Get today's spend so far (velocity tracking)
async function getTodaySpend(clientSlug) {
  const account = CLIENT_ACCOUNTS[clientSlug];
  if (!account) return null;

  const cacheKey = `today:${clientSlug}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const today = fmtDate(new Date());

  try {
    const data = await metaFetch(`${account.id}/insights`, {
      fields: 'spend,impressions,clicks,actions,action_values',
      time_range: JSON.stringify({ since: today, until: today }),
      level: 'account',
    });

    const result = parseInsights(data.data?.[0] || {});
    setCache(cacheKey, result);
    return result;
  } catch (err) {
    return { spend: 0, impressions: 0, clicks: 0, purchases: 0, revenue: 0, roas: 0 };
  }
}

// Enhanced overview with 7d + prior 7d for WoW comparison
async function getAllClientsOverviewEnhanced() {
  const cacheKey = 'overview:enhanced';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const ranges = getDateRanges();
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const prior7dEnd = new Date(yesterday);
  prior7dEnd.setDate(prior7dEnd.getDate() - 7);
  const prior7dStart = new Date(prior7dEnd);
  prior7dStart.setDate(prior7dStart.getDate() - 6);

  const results = await Promise.all(
    Object.entries(CLIENT_ACCOUNTS).map(async ([slug, account]) => {
      try {
        const [rawMtd, raw7d, rawPrior7d, todayData] = await Promise.all([
          getAccountInsights(account.id, ranges['mtd'].since, ranges['mtd'].until),
          getAccountInsights(account.id, ranges['7d'].since, ranges['7d'].until),
          getAccountInsights(account.id, fmtDate(prior7dStart), fmtDate(prior7dEnd)),
          getTodaySpend(slug),
        ]);
        const mtd = applyLTV(rawMtd, account);
        const d7 = applyLTV(raw7d, account);
        const prior7d = applyLTV(rawPrior7d, account);

        // WoW deltas
        const wow = {};
        if (prior7d.roas > 0) {
          const currRoas = d7.adjRoas != null ? d7.adjRoas : d7.roas;
          const prevRoas = prior7d.adjRoas != null ? prior7d.adjRoas : prior7d.roas;
          wow.roas = prevRoas > 0 ? ((currRoas - prevRoas) / prevRoas) * 100 : 0;
        }
        if (prior7d.spend > 0) wow.spend = ((d7.spend - prior7d.spend) / prior7d.spend) * 100;
        if (prior7d.cpa > 0) wow.cpa = ((d7.cpa - prior7d.cpa) / prior7d.cpa) * 100;

        // Anomaly detection: check if any metric is outside rubric
        const displayRoas = mtd.adjRoas != null ? mtd.adjRoas : mtd.roas;
        let status = 'healthy';
        if (account.rubric) {
          if (displayRoas < account.rubric.floor) status = 'critical';
          else if (displayRoas < account.rubric.caution) status = 'caution';
        }

        return {
          slug, name: account.name, rubric: account.rubric,
          ltvModel: account.ltvModel || 'raw',
          mtd, d7, wow, today: todayData, status
        };
      } catch (err) {
        return { slug, name: account.name, rubric: account.rubric, mtd: null, error: err.message, status: 'error' };
      }
    })
  );

  setCache(cacheKey, results);
  return results;
}

module.exports = {
  CLIENT_ACCOUNTS,
  getClientPerformance,
  getAllClientsOverview,
  getAllClientsOverviewEnhanced,
  getCampaignBreakdown,
  getTodaySpend,
  getDateRanges
};
