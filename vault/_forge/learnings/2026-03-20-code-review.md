---
type: lesson
date: 2026-03-20
status: active
source: code-review
importance: high
tags: [codex, code-review, dashboard, meta-ad-builder]
---

# Codex Review -- March 20, 2026

Codex CLI (GPT-5.4, xhigh reasoning) reviewed all uncommitted changes twice. First pass found 6 issues (all fixed before commit). Second pass on the commit found 5 additional dashboard issues (logged for next session).

## Pass 1: Findings & Fixes (All Resolved)

### P1 (Must Fix) -- All Resolved

1. **meta_ad_builder.py:206-209 -- Double JSON-encoded call_to_action**
   - `call_to_action` was wrapped in `json.dumps()` before being embedded in `object_story_spec` (which is also JSON-encoded). This turned the CTA into a string instead of a nested object.
   - **Fix:** Removed the inner `json.dumps()` so `call_to_action` stays as a dict within `video_data`.

2. **meta-api.js:128-134 -- 1-day range included today's partial data**
   - `safeRange(daysAgo(1))` resolved to `since=yesterday, until=today` because `daysAgo(1) >= yesterday` was always true.
   - **Fix:** Hardcoded 1-day to `{ since: yesterday, until: yesterday }` for a single completed day.

3. **meta-api.js:299 -- Daily chart series ignored attribution window**
   - `getDailyInsights()` never received the selected attribution window, so chart data always showed default attribution even when the user switched tabs.
   - **Fix:** Added `attribution` parameter to `getDailyInsights()`, passes `action_attribution_windows` to Meta API, and uses the window in `parseInsights()` and the cache key.

### P2 (Should Fix) -- All Resolved

4. **meta-api.js:299 -- Daily chart hardcoded to 30 days**
   - QTD, YTD, and custom ranges could exceed 30 days, but the daily series always fetched exactly 30. Charts would silently drop earlier dates.
   - **Fix:** Added `computeDailyDays()` helper that calculates days needed based on YTD and custom range, capped at 365.

5. **meta-api.js:379-383 -- Campaign insights limited to 50 rows, no pagination**
   - TBE has 157 campaigns. The old code would show at most 50.
   - **Fix:** Increased limit to 500, added pagination loop following `paging.next`.

### P3 (Nice to Have) -- Resolved

6. **meta_ad_builder.py:116 -- makedirs crash on bare filename**
   - `os.makedirs(os.path.dirname('creative.mp4'))` calls `makedirs('')` which fails.
   - **Fix:** Guard with `if output_dir:` before calling `makedirs`.

## Pass 2: Commit Review -- All Resolved

Codex reviewed the full commit diff and found 5 additional dashboard issues. All fixed same session.

### P1 -- All Resolved

7. **vault-reader.js:170 -- `pending` tickets excluded from health counts**
   - Only `open` and `in-progress` were treated as active. TBE/HABA tickets use `status: pending` heavily, so the dashboard underreported the work queue.
   - **Fix:** Added `'pending'` to the active status filter in both `getClientHealth()` and `getStats()`.

8. **meta-api.js:98-99 -- `fmtDate()` uses UTC, causing wrong day late afternoon**
   - `toISOString()` converts to UTC before extracting the date. After ~4pm Pacific, queries hit the wrong calendar day.
   - **Fix:** Rewrote `fmtDate()` to use local `getFullYear()`/`getMonth()`/`getDate()` instead of `toISOString()`.

### P2 -- All Resolved

9. **meta-api.js:415-418 -- Paginated campaign fetches don't carry auth headers**
   - Page 2+ used bare `fetch(paging.next)` without the access token. Could silently truncate results for large accounts.
   - **Fix:** Added `{ headers: { Authorization: 'Bearer ...' } }` to the paginated fetch call.

10. **index.html:898 -- Chart annotation plugin never loaded**
    - Config referenced `plugins.annotation` but `chartjs-plugin-annotation` was never imported. Rubric threshold lines didn't render.
    - **Fix:** Added `<script>` tag for `chartjs-plugin-annotation@3.1.0` CDN.

### P3 -- Resolved

11. **index.html:904 -- Revenue bar chart shows raw instead of LTV-adjusted**
    - When LTV model was active, headline metrics showed `adjRevenue` but the bar chart plotted raw `revenue`.
    - **Fix:** Changed chart data to `d.adjRevenue||d.revenue`.
