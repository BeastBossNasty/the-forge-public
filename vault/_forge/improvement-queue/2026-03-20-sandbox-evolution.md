---
type: project
date: 2026-03-20
status: open
source: regression-test
importance: medium
tags: [sandbox, evolution, testing]
---

# Sandbox Evolution Proposals -- 2026-03-20

Source: Regression test coverage gap analysis

## Proposal 1: Add More Scored Decisions (Medium effort)
**What:** Add 7+ additional decisions with four_d_score fields to reach the 10+ threshold
**Why:** Enables full testing of extract-patterns, analyze-rulesets, and self-improve pattern mining
**Which skills:** extract-patterns, analyze-rulesets, self-improve

## Proposal 2: Add Budget-Aware Project (Medium effort)
**What:** Add 1-2 projects with budget_hours/budget_dollars fields in frontmatter, with some spend tracked
**Why:** budget-check skill is completely untestable without this
**Which skills:** budget-check, orchestrator (budget integration)

## Proposal 3: Add Complex Meeting Transcript (Low effort)
**What:** Create a sandbox meeting with 2+ flagged decisions, 3+ action items, and speaker attribution
**Why:** process-meeting currently only has 1 simple meeting. Richer data tests extraction quality.
**Which skills:** process-meeting

## Proposal 4: Add Unclassified Krisp Meeting (Low effort)
**What:** Place a test meeting file in vault/_forge/krisp-inbox/unclassified/ with ambiguous attendees
**Why:** Tests krisp-status detection of stale unclassified meetings
**Which skills:** krisp-status, krisp-sync (classification logic)

## Proposal 5: Document API-Dependent Skills as Untestable in Sandbox (Low effort)
**What:** Note in sandbox _INDEX.md that krisp-sync, meta-ad-builder, process-lead, and capability-sprint require live connections and are tested separately
**Why:** Sets clear expectations about sandbox coverage limits
**Which skills:** krisp-sync, meta-ad-builder, process-lead, capability-sprint

## Priority Order
1. Proposal 1 (scored decisions) -- highest impact, unblocks 3 skills
2. Proposal 2 (budget project) -- unblocks budget-check
3. Proposal 3 (meeting transcript) -- low effort, improves process-meeting testing
4. Proposal 4 (unclassified meeting) -- low effort, quick win
5. Proposal 5 (documentation) -- housekeeping
