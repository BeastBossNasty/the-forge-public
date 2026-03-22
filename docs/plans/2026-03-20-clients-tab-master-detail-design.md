# Clients Tab -- Master-Detail Split Layout

**Date:** 2026-03-20
**Status:** Approved
**Approach:** B (Master-Detail Split)

---

## Layout

Full-width leaderboard at top (unchanged). Below it, persistent split layout:

- **Left panel (38%)** -- Scrollable client list with rich rows (~120px each):
  - Client name + rubric status badge
  - MTD ROAS (large, rubric-colored) + WoW delta badge
  - Mini sparkline (30d ROAS trend, ~40px, no axes)
  - MTD spend + revenue compact
  - Ticket count pill + action items count
  - Active state: gold left border + glow background

- **Right panel (62%)** -- Full detail for selected client:
  - Client name header + LTV label
  - Perf tabs (3d, 7d, 30d, MTD, YTD) with chart sync
  - 8 metric cards (including reach + frequency)
  - Two charts (ROAS line + Spend/Rev bars) that update per tab
  - Campaign breakdown table (7d)
  - Vault summary row (tickets, decisions, meetings, notes)

First client auto-selected on load.

## Interaction

- Click client row = instant highlight + right panel update
- No modal from Clients tab (modal still works from Command Center)
- Charts slice daily array to match selected time window

## Data Flow

- Initial load: enhanced overview + vault clients + full perf data for all 7 clients in parallel
- All data cached in memory -- client switching is instant after load
- Campaign breakdown fetched on-demand per client (first click, then cached)

## Bug Fix

Chart tab sync: selecting 3d/7d/30d/MTD/YTD slices the daily data array and re-renders charts to match the selected window.

## Files to Modify

- `dashboard/public/index.html` -- Clients tab HTML structure, CSS for split layout, JS for selection + chart sync
- `dashboard/api/meta-api.js` -- No changes needed (data already available)
