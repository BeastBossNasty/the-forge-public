---
type: pattern
date: 2026-03-19
status: active
source: pattern-extraction
confidence: 0.4
importance: medium
tags: [pattern, detection, seasonal, q4, holiday, regression]
related:
  - "[[2025-q4-holiday-push]]"
  - "[[2024-account-restructure]]"
  - "[[2026-03-19-q4-holiday-push-gift-products]]"
---

# Post-Holiday ROAS Regression Warning

## Trigger Condition
- Account sells gift/toy products with strong Q4 seasonal demand
- Q4 ROAS exceeds 2x the account's non-holiday baseline
- January approaches (or has just begun)
- Account has NOT demonstrated sustained high-ROAS performance outside of Q4 (if it has, see [[2026-03-19-momentum-post-q4-scaling]] instead)
- Context: Seasonal/gift e-commerce accounts where holiday demand drives the ROAS spike rather than structural improvements

## Recommended Action
1. Pre-plan January budget reduction by December 15 -- do not wait for January data to confirm the drop
2. Reduce spend to pre-Q4 baseline levels (or lower) for January-February
3. Do NOT maintain holiday-level spend into Q1 -- the demand driver (gift buying) disappears
4. Set expectations with the client before January: the ROAS will drop to baseline regardless of what the agency does
5. Use January-February to plan creative refreshes and positioning work for the off-season
6. Expected timeline: ROAS returns to non-holiday baseline within 30 days of holiday window closing

## Anti-Pattern (What NOT to Do)
Interpreting Q4 ROAS as a new permanent performance level. The lift is demand-driven, not structural. Maintaining holiday spend into Q1 burns budget at baseline ROAS.

## Evidence
| Source | Client | Date | Outcome | Score |
|--------|--------|------|---------|-------|
| [[2025-q4-holiday-push]] | haba | 2025-10-15 | improved (but Jan 2026 dropped to 3.18x) | 0.8 |
| [[2024-account-restructure]] | haba | 2024-10-01 | neutral (Jan 2025 dropped to 4.19x) | 0.7 |

**Total evidence points:** 2 (Jan 2025: 4.19x regression, Jan 2026: 3.18x regression)
**Success rate:** N/A (detection pattern -- the regression occurred 100% of the time)

## Confidence Rationale
Confidence at 0.4 because this is an inferred detection pattern with a known counter-example. The regression was observed in two consecutive years on HABA, but Bella Luna did NOT regress in Q1 2026 (11.80x ROAS in January, 21.76x in February). The difference: Bella Luna had structural momentum (mature algorithm, 12+ months of continuous optimization on a consolidated structure) while HABA's gains were demand-driven only. This pattern applies when the Q4 lift is seasonal rather than structural.

**Counter-evidence:** Bella Luna Q1 2026 double-down (improved) -- maintained aggressive spend and ROAS increased rather than regressed. This suggests the regression is conditional on account maturity, not universal.

## Related Patterns
- [[2026-03-19-q4-holiday-push-gift-products]] -- the positive holiday pattern that precedes this regression
- [[2026-03-19-momentum-post-q4-scaling]] -- the counter-pattern for accounts with structural momentum
