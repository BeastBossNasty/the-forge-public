# Pattern Library

Reusable patterns extracted from scored decisions, anomalies, and experience. Each pattern describes a trigger condition, recommended action, and supporting evidence.

## How Patterns Are Created
- **Auto-extracted:** `/extract-patterns` mines scored decisions for what worked and what failed
- **Manual:** Jake logs patterns from experience via `/extract-patterns` with manual mode

## Pattern Types
- **Success patterns:** Actions that produced improved outcomes under specific conditions
- **Anti-patterns:** Actions that worsened outcomes -- what to avoid
- **Detection patterns:** Early warning signals that predict anomalies

## Confidence Scale
- 0.0-0.5: Single data point or unvalidated hypothesis
- 0.5-0.7: 2-3 corroborating evidence points
- 0.7-0.9: 4+ evidence points, consistent results
- 0.9+: Cross-client validation, high certainty

## Patterns

### Success Patterns
- **[[2026-03-19-efficiency-over-volume-single-structure]]** -- Cap spend at efficiency ceiling; prioritize ROAS over volume (Bowling + GGB, confidence 0.6)
- **[[2026-03-19-q4-holiday-push-gift-products]]** -- Scale budget into Q4 for gift/toy products with proven holiday demand (HABA + Bella Luna, confidence 0.7)
- **[[2026-03-19-campaign-consolidation-step-change]]** -- Consolidate fragmented campaigns to 2-3; produces step-change when demand fundamentals are sound (Bella Luna improved, HABA neutral, confidence 0.5)
- **[[2026-03-19-momentum-post-q4-scaling]]** -- Maintain aggressive spend post-Q4 when structural momentum holds (Bella Luna, confidence 0.5)

### Anti-Patterns
- **[[2026-03-19-aggressive-scaling-cpa-blowout]]** -- Do not scale spend 3-4x without structural changes or demand support (Bowling + GGB, confidence 0.6)
- **[[2026-03-19-seasonal-demand-floor]]** -- Spend must match demand calendar; off-season overspend produces negative ROAS (GGB, confidence 0.5)

### Detection Patterns
- **[[2026-03-19-post-holiday-regression-warning]]** -- Q4 ROAS spikes do not carry into Q1 for demand-driven accounts; exceptions exist for structurally mature accounts (HABA, confidence 0.4)

---
*Last extraction: 2026-03-19 (round 2) | Total decisions analyzed: 9 (6 improved, 2 worsened, 1 neutral) | Clients: bowling, haba, bella-luna, ggb*
