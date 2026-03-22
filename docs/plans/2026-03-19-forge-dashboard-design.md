# The Forge -- Command Center Dashboard Design

**Date:** 2026-03-19
**Status:** Approved
**Approach:** B (Local Express server + live vault reads)

---

## Architecture

- Express server reading vault filesystem in real-time
- Vanilla JS frontend with client-side tab routing
- Chart.js for data visualizations
- gray-matter for YAML frontmatter parsing
- API endpoints parse markdown + frontmatter on the fly
- No build step -- just `npm start` and open browser

## Visual Design

- VSM glassmorphism style: deep navy (#020617), gold (#D4AF37), blue (#3b82f6)
- Oswald headings, Inter body text
- Glass panels with backdrop-filter blur
- Animated grid background + pulsing orb
- Card hover effects (5px lift, reveal hidden content)
- Functional animations (status bars, chart transitions)

## Navigation (Top Nav Bar)

1. **Command Center** -- Morning briefing. Client health grid, open tickets, upcoming meetings, decisions pending review, anomalies.
2. **Clients** -- 6 client cards. Click to expand: ROAS trend, open tickets, decisions, meetings, calendar status.
3. **Skills** -- 23 skills grouped by category. Click for description, status.
4. **Vault** -- File explorer/search. Browse structure, recent changes, search notes.
5. **Activity** -- Timeline feed of all actions with filters.

## Persistent Elements

- Top nav with Forge logo + gold anvil icon
- Clock / current date
- Animated background (grid overlay + pulsing orb)

## API Endpoints

- GET /api/clients -- list all clients with health summary
- GET /api/clients/:slug -- full client detail (tickets, decisions, meetings, snapshots)
- GET /api/skills -- list all skills with metadata
- GET /api/tickets -- all open tickets across clients
- GET /api/activity -- recent vault changes
- GET /api/vault/browse?path= -- directory listing
- GET /api/vault/search?q= -- full-text search across vault
- GET /api/stats -- aggregate stats for command center

## Future Path

- Deploy to local network for team access
- Add WebSocket for live updates
- Integrate Meta API data for real-time client metrics
