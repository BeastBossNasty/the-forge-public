---
type: pattern
date: 2026-03-19
status: active
source: pattern-extraction
confidence: 0.5
importance: high
tags: [pattern, anti-pattern, seasonal, demand, meta-ads, budget]
related:
  - "[[2024-aug-crisis]]"
  - "[[2025-spend-reduction]]"
  - "[[2026-03-19-aggressive-scaling-cpa-blowout]]"
---

# Seasonal Demand Floor -- Spend Must Match Demand Calendar

## Trigger Condition
- Product category has sharp seasonal demand cycles (gifting, holidays, events)
- Off-season months have no natural purchasing intent for the product
- Current monthly spend exceeds $5,000 during a non-peak period
- Historical data shows ROAS drops below breakeven (< 1.0x) in specific months
- Context: Highly seasonal e-commerce businesses like gift baskets, holiday decorations, seasonal foods

## Recommended Action
1. Map the annual demand calendar: identify peak months (gifting holidays) and dead zones (no gifting occasions)
2. Set off-season monthly spend to $2,000-$5,000 maximum (maintenance/retargeting only)
3. Concentrate 70-80% of annual budget into peak months (aligned to demand calendar)
4. If a month has no gifting occasion and no historical ROAS above 2x, spend should be near-zero
5. Monitor July as a swing month -- brief July 4th demand exists but fades quickly
6. Expected outcome: higher blended annual ROAS from eliminating money-losing months

## Anti-Pattern (What NOT to Do)
Maintaining high spend year-round for a seasonal business. No amount of ad spend can create gift-buying demand that does not exist. Spending $20k/month in August on gift baskets is paying Meta to show your ads to people who are not buying gifts.

## Evidence
| Source | Client | Date | Outcome | Score |
|--------|--------|------|---------|-------|
| [[2024-aug-crisis]] | ggb | 2024-08-15 | worsened (0.74x and 0.90x ROAS, $7,200 loss) | 0.7 |
| [[2025-spend-reduction]] | ggb | 2025-01-01 | improved (80% annual spend cut, 29% ROAS improvement) | 0.8 |

**Total evidence points:** 2 (paired inverse proof on same client)
**Success rate:** 100% (high off-season spend failed; seasonal concentration worked)

## Confidence Rationale
Confidence at 0.5 due to single-client validation. GGB's data is compelling -- maintaining $20k/month in Aug-Sep lost money, while concentrating budget on seasonal peaks in 2025 produced 29% better ROAS on 80% less spend. The pattern is likely specific to highly seasonal categories (gift baskets, holiday products) and may not apply to evergreen products. To raise to 0.7+, need a second seasonal client that shows the same demand-floor behavior.

## Related Patterns
- [[2026-03-19-aggressive-scaling-cpa-blowout]] -- related: both patterns involve spending beyond what the market can absorb
- [[2026-03-19-q4-holiday-push-gift-products]] -- the flip side: concentrating spend during peak demand works
