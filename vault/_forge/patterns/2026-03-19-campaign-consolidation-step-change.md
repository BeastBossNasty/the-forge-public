---
type: pattern
date: 2026-03-19
status: active
source: pattern-extraction
confidence: 0.5
importance: high
tags: [pattern, campaign-structure, consolidation, meta-ads]
related:
  - "[[2024-retrospective-consolidation]]"
  - "[[2024-account-restructure]]"
---

# Campaign Consolidation Produces Step-Change (Conditional)

## Trigger Condition
- Account has 10+ active campaigns from accumulated legacy management
- Budget is fragmented across many campaigns, preventing algorithmic learning
- Individual campaigns do not have enough conversion volume to exit learning phase
- CPA is elevated or ROAS is degraded compared to historical norms
- Context: Meta Ads accounts with fragmented structures from prior management eras or accumulated promotional campaigns

## Recommended Action
1. Consolidate all active campaigns down to 2-3: a primary Advantage+ CBO campaign, a seasonal/promotional ABO campaign, and optionally a retargeting campaign
2. Pause all legacy campaigns (do not delete -- they contain historical data)
3. Allow 4-6 weeks for the consolidated structure to optimize before evaluating results
4. Monitor for immediate CPA compression and ROAS improvement in the first month
5. Expected outcome: accounts with genuine demand see a permanent step-change; accounts with demand-side problems see a temporary seasonal bump

## Anti-Pattern (What NOT to Do)
Expecting consolidation alone to fix demand-side problems. If the product-market fit, creative assets, or audience targeting are the bottleneck, consolidation removes structural drag but cannot create demand.

## Evidence
| Source | Client | Date | Outcome | Score |
|--------|--------|------|---------|-------|
| [[2024-retrospective-consolidation]] | bella-luna | 2024-11-01 | improved (permanent step-change: 6.17x -> 11x+ ROAS, sustained 14+ months) | 0.95 |
| [[2024-account-restructure]] | haba | 2024-10-01 | neutral (seasonal bump: Q4 improved but Q1-Q2 2025 reverted to 2-3x baseline) | 0.7 |

**Total evidence points:** 2 (cross-client, divergent outcomes)
**Success rate:** 50% for permanent improvement, 100% for short-term improvement

## Confidence Rationale
Confidence at 0.5 due to divergent outcomes across clients. Bella Luna's consolidation was transformative and permanent. HABA's was structural housekeeping that removed drag but did not solve the underlying demand problem (German brand positioning in US market, weak creative). The pattern works, but the magnitude and durability of the improvement depends on whether demand-side fundamentals are sound. Consolidation is necessary but not sufficient.

## Related Patterns
- [[2026-03-19-efficiency-over-volume-single-structure]] -- related structural simplification pattern
