# Ember & Bloom -- Sandbox Client

**This is a fictional client for testing skills and commands. Data is fake but realistic.**

**Sandbox Version:** 3.0 (evolved 2026-03-20)

Ember & Bloom is a premium DTC coffee subscription brand. They sell single-origin, small-batch roasted coffee with a focus on sustainability and direct trade relationships.

## Key Links
- [[performance-benchmarks]] -- KPI targets and ROAS thresholds
- [[brand-voice]] -- Brand guidelines
- [[creative-guidelines]] -- Creative specs
- [[target-audiences]] -- Audience definitions
- [[content-calendar]] -- Upcoming content pipeline

## Strategy
Balanced growth model. Target 4x blended ROAS with aggressive prospecting and tight retargeting. Subscription conversion is the primary KPI, with one-time purchases as secondary.

## Test Data Summary

### Decisions (11)
- [[2025-06-15-initial-broad-targeting-test]] -- Worsened (scored). Broad targeting baseline test.
- [[2025-07-10-switch-to-interest-targeting]] -- Improved (scored). Interest-based audience targeting pivot.
- [[2025-08-01-summer-cold-brew-promo]] -- Improved (scored). Seasonal offer/promotion strategy.
- [[2025-08-20-landing-page-redesign]] -- Improved (scored). Landing page optimization for conversion.
- [[2025-09-15-expand-to-instagram-reels]] -- Improved (scored). Platform expansion to Reels.
- [[2025-10-01-fall-seasonal-creative-refresh]] -- Worsened (scored). Seasonal creative strategy refresh.
- [[2025-11-15-black-friday-aggressive-spend]] -- Improved (scored). Aggressive budget allocation for Black Friday.
- [[2025-12-01-consolidate-campaigns]] -- Improved (scored). Campaign consolidation success.
- [[2026-01-15-launch-retargeting]] -- Improved (scored). Retargeting launch success.
- [[2026-02-10-scale-prospecting-50pct]] -- Worsened (scored). Over-scaling failure.
- [[2026-03-01-scale-prospecting-budget]] -- Active, unscored. 20% scale, CPA trending up.

### Anomalies (1)
- [[2026-03-15-cpa-spike]] -- Active. CPA $36.20, above $34 threshold.

### Tickets (3)
- [[2026-03-10-refresh-ugc-creative]] -- Open, due 2026-03-20. UGC creative refresh.
- [[2026-03-20-costa-rica-creative-production]] -- Open. Creative production for Costa Rica Origin Launch.
- [[2026-03-20-costa-rica-campaign-build]] -- Open. Campaign build and launch for Costa Rica Origin Launch.

### Lessons (1)
- [[2026-02-24-dont-scale-above-20pct]] -- Extracted from the 50% scale failure.

### Meetings (2)
- [[2026-03-12-weekly-check-in]] -- Weekly with Sarah Chen. Discussed CPA trend, creative pipeline.
- [[2026-03-20-quarterly-strategy-review]] -- Quarterly strategy review. Roadmap and performance deep-dive.

### Snapshots (1)
- [[2026-03-10-weekly-snapshot]] -- Week of 3/3-3/9 performance data.

### Stakeholders (1)
- [[sarah-chen]] -- Head of Marketing, primary contact.

### Projects (2)
- [[2026-03-15-spring-campaign-refresh]] -- Orchestrator-managed, 3 phases.
- [[2026-03-20-costa-rica-origin-launch]] -- New single-origin product launch campaign.

## Version History
- **v1.0 (2026-03-18):** Initial sandbox setup. 1 decision, 1 anomaly, 1 ticket, benchmarks, brand docs, pipeline.
- **v2.0 (2026-03-19):** Post-regression-test evolution. Added 3 scored decisions, 1 lesson, 1 meeting, 1 snapshot, 1 stakeholder, 1 orchestrator project. Now tests: score-decisions, process-meeting output verification, generate-report data, orchestrator project management, reflect (with lessons and stakeholders), briefing (with snapshots and meetings).
- **v3.0 (2026-03-20):** Full decision history build-out. Added 7 historical decisions (2025-06 through 2025-11) covering audience targeting, creative strategy, budget allocation, platform expansion, seasonal strategy, offer/promotion, and landing page optimization. Total: 7 improved, 3 worsened, 1 neutral/active. Added Costa Rica Origin Launch project with 2 supporting tickets (creative production + campaign build). Added quarterly strategy review meeting. Decision corpus now large enough to test temporal decay, category success rates, and pattern extraction at scale.

## Testing Coverage Notes

### Skills Requiring Live APIs (Not Testable in Sandbox)
- **krisp-sync** -- Requires live Krisp MCP connection
- **meta-ad-builder** -- Requires YouTube URLs + Meta API credentials
- **process-lead** -- Requires SIO API connection
- **capability-sprint** -- Requires live internet search + GitHub API
- **check-inbox** -- Requires live Gmail MCP (partial: email routing logic testable)
- **performance-review** -- Partial: vault analysis works, live platform pull does not
- **krisp-status** -- Partial: can check unclassified backlog, cannot verify MCP connection

These skills are validated through live usage, not sandbox regression testing.
