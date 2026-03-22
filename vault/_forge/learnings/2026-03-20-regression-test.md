---
type: lesson
date: 2026-03-20
status: active
source: regression-test
tags: [regression-test, sandbox, quality]
---

# Regression Test Results -- 2026-03-20

## Sandbox Version: 2.0

## Results

| Skill | Status | Notes |
|-------|--------|-------|
| briefing | PASS | Mentions 4x ROAS + $34 CPA benchmarks, flags CPA anomaly ($36.20), identifies 4 overdue review dates, lists UGC ticket due today, references project quality gate blocker |
| reflect | PASS | Catches overdue 3/1 budget scale (12 days), flags CPA anomaly, identifies scaling-without-creative pattern, finds contradiction between lesson and 3/1 decision, spots 4 gaps |
| check-tickets | PASS | Finds UGC ticket (due today, 0/5 criteria), identifies all criteria need human action, checks project phase status and quality gate |
| weekly-report | PASS | References all benchmarks, notes no live data, covers all 3 scored decisions with metrics, provides campaign-level breakdown |
| save-decision | PASS | Created properly formatted decision with all 9 frontmatter fields. Cleaned up successfully. |
| create-ticket | PASS | Created properly formatted ticket with frontmatter and acceptance criteria. Cleaned up successfully. |
| performance-review | PASS | Full campaign breakdown from snapshot, references all benchmarks, identifies decision outcomes, provides 4 prioritized recommendations |
| check-inbox (send) | SKIPPED | Email send test skipped -- sends real email, not appropriate for routine regression |

## Overall: 7/7 passing (1 skipped)

## Issues Found
- None. All tested skills produced correct, well-structured output matching pass criteria.

## Compared to Prior Run (2026-03-19)
- Prior run: 8/8 passing (included check-inbox send test)
- No regressions detected between runs
- Quality of output appears consistent or improved (more cross-referencing between decisions, lessons, and anomalies)

## Sandbox Evolution Analysis

### Coverage Summary
- Skills ready to test: 12 of 25 (48%)
- Skills needing enhanced sandbox data: 6 of 25 (24%)
- Skills requiring live APIs/external systems: 7 of 25 (28%)

### Critical Gaps
1. **Scored decisions**: Sandbox has 3 scored decisions but analyze-rulesets and self-improve need 10+ per client. Current decisions DO have four_d_score fields, but more volume is needed.
2. **Budget-aware projects**: No projects with budget fields -- budget-check skill untestable.
3. **Complex orchestrator project**: Existing project is adequate for basic testing but doesn't exercise multi-phase quality gates with real ticket dependencies.
4. **Process-meeting depth**: Only 1 meeting with limited decisions/action items. Needs a richer transcript test case.

### Proposals
See vault/_forge/improvement-queue/2026-03-20-sandbox-evolution.md for detailed proposals.
