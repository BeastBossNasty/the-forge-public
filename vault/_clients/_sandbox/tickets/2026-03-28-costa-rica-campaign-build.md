---
type: ticket
client: _sandbox
date: 2026-03-28
status: open
source: orchestrator
confidence: 0.8
importance: high
tags: [meta-ads, campaign-build, origin-series, ticket]
due: 2026-03-31
assignee: "Jake"
budget_hours: 3
budget_dollars: 0
spent_hours: 0
spent_dollars: 0
related:
  - "[[2026-04-01-costa-rica-origin-launch]]"
  - "[[2026-03-25-costa-rica-creative-production]]"
  - "[[performance-benchmarks]]"
---

# Build Costa Rica Tarrazu Campaign in Meta

## Description
Build the full Meta Ads campaign structure for the Costa Rica Tarrazu origin launch. This is internal platform work with no external spend -- all hours are Voltage labor. Blocked until Phase 1 quality gate passes (all 3 creatives approved by Sarah).

## Budget Status
| Category | Budgeted | Spent | Remaining | Status |
|----------|----------|-------|-----------|--------|
| Hours    | 3        | 0     | 3         | Green  |
| Dollars  | $0       | $0    | $0        | N/A    |

## Acceptance Criteria
- [ ] Campaign structure built: 1 CBO campaign, 2 ad sets (prospecting + retargeting), 3 ads per ad set
- [ ] Audience targeting configured: prospecting uses origin-series interests (specialty coffee, single origin, fair trade); retargeting uses 180-day purchasers + 30-day site visitors excluding recent purchasers
- [ ] Pixel events verified: Purchase, AddToCart, and InitiateCheckout firing correctly on the Tarrazu product page

## Campaign Spec

### Campaign Level
- Objective: Sales (Purchase optimization)
- Budget: CBO at $150/day
- Bid strategy: Lowest cost (no cap)

### Ad Set: Prospecting
- Budget allocation: ~$100/day (CBO will flex)
- Audiences: Specialty coffee interests, single-origin buyers, fair trade enthusiasts. Lookalike 1% of past 90-day purchasers.
- Exclusions: 30-day purchasers, existing subscribers
- Placements: Automatic (let Meta optimize)

### Ad Set: Retargeting
- Budget allocation: ~$50/day (CBO will flex)
- Audiences: 180-day purchasers who haven't bought in 30 days + 30-day site visitors
- Exclusions: 7-day purchasers (too recent)
- Placements: Feed + Stories only

### Ads
- 3 ads per ad set using the 3 approved video creatives
- Each ad gets its own copy variant matching the creative angle

## Notes
[2026-03-28 09:00] Ticket created. Waiting on Phase 1 quality gate before starting.
