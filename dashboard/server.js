require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const path = require('path');
const apiRoutes = require('./api/routes');
const meta = require('./api/meta-api');

const app = express();
const PORT = 3000;

// Meta API routes (before static to ensure they match first)
app.get('/api/meta/overview', async (req, res) => {
  try {
    const data = await meta.getAllClientsOverview();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/meta/overview/enhanced', async (req, res) => {
  try {
    const data = await meta.getAllClientsOverviewEnhanced();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/meta/clients/:slug', async (req, res) => {
  try {
    const opts = {};
    if (req.query.attribution) opts.attribution = req.query.attribution;
    if (req.query.since && req.query.until) {
      opts.customSince = req.query.since;
      opts.customUntil = req.query.until;
    }
    const data = await meta.getClientPerformance(req.params.slug, opts);
    if (!data) return res.status(404).json({ error: 'No Meta account for this client' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/meta/clients/:slug/campaigns', async (req, res) => {
  try {
    const data = await meta.getCampaignBreakdown(req.params.slug);
    if (!data) return res.status(404).json({ error: 'No Meta account for this client' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Skill detail route (before router mount -- Express 5 param route workaround)
const vault = require('./api/vault-reader');
app.get('/api/skills/:name', (req, res) => {
  const detail = vault.getSkillDetail(req.params.name);
  if (!detail) return res.status(404).json({ error: 'Skill not found' });
  res.json(detail);
});

// Vault API routes
app.use('/api', apiRoutes);

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

// SPA fallback (skip API routes)
app.get('/{*splat}', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  ⚒️  THE FORGE is running at http://localhost:${PORT}\n`);
});
