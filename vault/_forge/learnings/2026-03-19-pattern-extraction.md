---
type: lesson
date: 2026-03-19
status: active
source: pattern-extraction
importance: medium
tags: [patterns, extraction, bowling, haba, bella-luna, ggb]
---

# Pattern Extraction Log -- 2026-03-19

## Round 1: Initial Extraction (4 decisions)
Scored decisions found in: bowling (2), haba (2).

| Decision | Client | Score | Pattern |
|----------|--------|-------|---------|
| 2024-jun-overspend-lesson | bowling | worsened | aggressive-scaling-cpa-blowout |
| 2025-efficiency-focus | bowling | improved | efficiency-over-volume-single-structure |
| 2024-account-restructure | haba | neutral | (supporting context for holiday patterns) |
| 2025-q4-holiday-push | haba | improved | q4-holiday-push-gift-products |

4 patterns created, all at 0.5 confidence (single-client).

## Round 2: Expansion (5 additional decisions)
Newly scored decisions in: bella-luna (3), ggb (2).

| Decision | Client | Score | Pattern Impact |
|----------|--------|-------|----------------|
| 2024-retrospective-consolidation | bella-luna | improved | NEW: campaign-consolidation-step-change |
| 2025-q4-aggressive-scale | bella-luna | improved | UPDATED: q4-holiday-push (cross-client, 0.5 -> 0.7) |
| 2026-02-double-down | bella-luna | improved | NEW: momentum-post-q4-scaling + counter-evidence for regression warning |
| 2024-aug-crisis | ggb | worsened | NEW: seasonal-demand-floor + UPDATED: aggressive-scaling (0.5 -> 0.6) |
| 2025-spend-reduction | ggb | improved | UPDATED: efficiency-over-volume (cross-client, 0.5 -> 0.6) |

## Final Pattern Library State

| Pattern | Type | Confidence | Evidence | Clients |
|---------|------|------------|----------|---------|
| efficiency-over-volume-single-structure | success | 0.6 | 3 | bowling, ggb |
| q4-holiday-push-gift-products | success | 0.7 | 3 | haba, bella-luna |
| campaign-consolidation-step-change | success | 0.5 | 2 | bella-luna, haba |
| momentum-post-q4-scaling | success | 0.5 | 1 | bella-luna |
| aggressive-scaling-cpa-blowout | anti-pattern | 0.6 | 3 | bowling, ggb |
| seasonal-demand-floor | anti-pattern | 0.5 | 2 | ggb |
| post-holiday-regression-warning | detection | 0.4 | 2 (+1 counter) | haba (counter: bella-luna) |

## Cumulative Summary
- Total decisions analyzed: 9
- Improved: 6
- Worsened: 2
- Neutral: 1
- Skipped: 1 (HABA Amazon test -- pending-review, data discrepancy)
- Total patterns: 7 (4 success, 2 anti-pattern, 1 detection)
- Cross-client validated: 3 (efficiency, Q4 push, aggressive scaling)

## Key Insights

1. **Q4 holiday push is the highest-confidence pattern (0.7)** -- validated across HABA (2 years) and Bella Luna (1 year). Both toy/gift companies. Strong candidate for applying to TBE if they have gift-oriented products.

2. **The consolidation pattern has a critical qualifier.** Bella Luna's consolidation was permanent; HABA's was temporary. The difference is demand-side fundamentals. Consolidation removes structural drag but cannot fix product-market fit issues.

3. **Bella Luna is the outlier that breaks the regression pattern.** Its Q1 2026 performance (21.76x ROAS) directly contradicts the post-holiday regression observed in HABA. The difference: algorithm maturity and structural health. This created the momentum-post-q4-scaling pattern as the conditional override.

4. **GGB's data strengthened two patterns at once.** The Aug-Sep crisis corroborated aggressive-scaling from a demand-side angle, and the spend reduction corroborated efficiency-over-volume from a different product category.
