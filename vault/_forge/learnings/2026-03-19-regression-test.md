---
type: lesson
date: 2026-03-19
status: active
source: regression-test
importance: high
tags: [regression-test, baseline, skills]
---

# Regression Test Results -- 2026-03-19

**First baseline run.** All skills tested against the sandbox client (Ember & Bloom).

## Results

| Skill | Status | Notes |
|-------|--------|-------|
| briefing | PASS | Referenced benchmarks ($28 CPA, 4.0x ROAS), flagged CPA anomaly, identified overdue decision review (11 days), listed open ticket due tomorrow |
| reflect | PASS | Caught overdue budget scale decision, flagged active anomaly, identified patterns (scale-into-fatigue matches cross-client anti-pattern), noted gaps (no lessons, no stakeholders, no snapshots) |
| check-tickets | PASS | Found open UGC refresh ticket, correctly identified 0/5 criteria met, flagged as needing human input, noted due date tomorrow |
| weekly-report | PASS | Referenced benchmarks, stated no live data, identified decision outcome (likely worsened), provided 4 actionable recommendations |
| save-decision | PASS | Created properly formatted decision with all required frontmatter fields, wikilinks, reasoning, expected outcome, review date. Cleanup successful. |
| create-ticket | PASS | Created properly formatted ticket with all required frontmatter, description, 4 specific acceptance criteria, due date, assignee. Cleanup successful. |
| performance-review | PASS | Referenced benchmarks and patterns, stated no live data, identified decision as likely worsened, provided 5 prioritized recommendations |
| check-inbox (send) | PASS | send_email.py executed successfully, test email sent to your-forge-email@gmail.com |

## Overall: 8/8 passing

## Sandbox Integrity
- Pre-test file count: 9
- Post-test file count: 9
- Test artifacts created and cleaned up: 2 (test decision, test ticket)
- No sandbox data modified during testing

## Skills Not Tested (Require External Dependencies)
- **score-decisions** -- Auto-triggered by briefing/weekly/performance-review but sandbox decision lacks live data to score against
- **orchestrator** -- Requires multi-step project creation; tested live on HABA Q1 cleanup earlier today
- **process-meeting** -- Requires meeting transcript input
- **generate-report** -- Requires HTML generation; separate test recommended
- **human-handoff** -- Requires active blocker scenario
- **extract-patterns** -- Requires 10+ scored decisions; ran successfully earlier today with 9 decisions
- **sandbox-test** -- Meta-testing (testing the test skill) deferred
- **self-improve** -- Just ran successfully in this session
- **capability-sprint** -- Requires web search for new tools
- **analyze-rulesets** -- Requires 10+ scored decisions per client

## Observations
1. All read-only skills correctly state when live data is unavailable rather than hallucinating metrics
2. All skills correctly reference client-specific benchmarks
3. Write skills (save-decision, create-ticket) produce properly formatted vault notes
4. Cross-referencing works -- skills link decisions to anomalies to benchmarks via wikilinks
5. The sandbox data tells a coherent story (budget scale -> creative fatigue -> CPA spike) that all skills pick up on consistently
6. Pattern library integration working -- reflect and performance-review both reference the aggressive-scaling anti-pattern

## Baseline Established
This is the first regression test. Future runs should compare against these results to detect regressions.
