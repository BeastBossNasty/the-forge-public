# Client Workspace -- Full-Width Dedicated Tabs

**Date:** 2026-03-20
**Status:** Approved
**Approach:** B+C (Full workspace with persistent client sidebar)

---

## Navigation

- Clients tab shows overview (leaderboard + compact list)
- Click client -> full-width workspace replaces the view
- Persistent thin sidebar (56px) with client initials in rubric-colored circles
- Active client has gold ring, hover shows tooltip, click switches instantly
- Back arrow at top of sidebar returns to overview

## Sub-Tabs

### Overview (default)
- Hero: big ROAS + rubric status badge + compact spend/rev/purchases
- Time window tabs (3d/7d/30d/MTD/YTD) that sync metrics + charts
- 8 metric cards at full size
- Two charts at 300px height, full width, synced to time window

### Campaigns
- Full-width sortable table (click headers to sort)
- Columns: Campaign, Spend, Revenue, ROAS, Purchases, CPA, Reach, Freq, CTR
- Performance-colored left borders (green top, red bottom)

### Vault
- Tickets with aging, importance, due dates
- Decisions with status, confidence, review date
- Meetings with date and summary
- Each section collapsible with count badges

## Files
- dashboard/public/index.html (CSS + HTML + JS)
