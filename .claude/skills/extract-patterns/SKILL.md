---
name: extract-patterns
description: Mine client decisions and anomalies for reusable patterns. Analyzes scored decisions, identifies what worked and what failed, and saves structured pattern definitions to vault/_forge/patterns/ with deduplication. Supports both auto-extraction and manual pattern creation.
---

# Extract Patterns

## Purpose
Mine completed work for reusable knowledge. Analyze scored decisions and anomalies to find what worked, what failed, and what was unexpected. Distill those findings into structured patterns that make future decisions faster and smarter.

Also supports manual pattern creation when Jake wants to log a pattern from experience without tying it to a specific project.

## When to Run
- Manually via `/extract-patterns [client]` to analyze a specific client's decisions
- During `/self-improve` when enough scored decisions exist (threshold: 10+ scored decisions across all clients)
- When Jake says "save this as a pattern" or describes a pattern from experience (manual mode)

## Input
- **client** (optional): Client slug (e.g., `bella-luna`, `bowling`). If omitted, scan all clients.
- **manual** (optional): If Jake describes a pattern directly, skip the extraction pipeline and create the pattern file from his description.

## Mode: Auto-Extraction

### Steps

1. **Gather scored decisions:**
   - If a client is specified, read all decisions in `vault/_clients/[client]/decisions/`
   - If no client, scan all client folders: `vault/_clients/*/decisions/`
   - Filter to decisions that have a `four_d_score` field (already scored by the 4D system)
   - Skip decisions already tagged with `patterns_extracted: true` in frontmatter

2. **Gather supporting context:**
   For each scored decision, also read:
   - Client benchmarks from `vault/_clients/[client]/benchmarks/performance-benchmarks.md`
   - Related anomalies from `vault/_clients/[client]/anomalies/` (same date range)
   - Related lessons from `vault/_clients/[client]/lessons/`
   - Agency-wide lessons from `vault/_agency/lessons/` for cross-reference

3. **Analyze validated decisions (four_d_score: improved):**
   - Identify the conditions under which they were made (context, metrics, timing)
   - Note the magnitude of improvement and confidence level
   - Extract the generalizable pattern: "When [trigger condition], then [action] tends to produce [outcome]"
   - Look for commonalities across clients (same pattern working in multiple accounts)

4. **Analyze failed decisions (four_d_score: worsened):**
   - Identify what the expected outcome was vs. what actually happened
   - Look for common factors: wrong timing, wrong context, insufficient data
   - Extract the anti-pattern: "When [trigger condition], avoid [action] because [reason]"

5. **Analyze anomalies:**
   - Review anomalies that correlate with decision periods
   - Identify which were anticipated and which were surprises
   - For surprises, determine if there were early warning signs that were missed
   - Extract detection patterns: "Watch for [early signal] as it may indicate [anomaly]"

6. **Deduplicate against existing patterns:**
   - Read all pattern files in `vault/_forge/patterns/` (skip `_INDEX.md` -- it is a navigation page, not a pattern)
   - For each candidate pattern, check if a similar pattern already exists:
     - Same trigger condition AND same recommended action = duplicate, skip
     - Same trigger condition BUT different action = variant, create with cross-reference
     - Similar but distinct trigger condition = new pattern, create
   - If an existing pattern is confirmed by new evidence, update its confidence and add the new evidence source

7. **Write pattern files:**
   - Save each new pattern to `vault/_forge/patterns/YYYY-MM-DD-short-description.md`
   - Use the pattern format defined below
   - Update `vault/_forge/patterns/_INDEX.md` with the new entries

8. **Mark decisions as extracted:**
   - Add `patterns_extracted: true` to the frontmatter of each decision that was analyzed
   - This prevents re-processing on future runs

9. **Log results:**
   - Save a summary to `vault/_forge/learnings/YYYY-MM-DD-pattern-extraction.md`

## Mode: Manual Pattern Creation

When Jake describes a pattern directly (e.g., "save this as a pattern: when CPAs spike during a scale-up, pause for 48 hours before cutting"):

1. Parse the description into the pattern format (trigger, action, anti-pattern if mentioned)
2. Set `source: manual` and `confidence: 0.6` (manual patterns from experienced practitioners start higher than single-data-point extractions)
3. Ask Jake for any additional context (which clients, what evidence)
4. Deduplicate against existing patterns
5. Save to `vault/_forge/patterns/`
6. Update the index

## Pattern File Format

```markdown
---
type: pattern
date: YYYY-MM-DD
status: active
source: [pattern-extraction | manual]
confidence: 0.0-1.0
importance: [low | medium | high]
tags: [pattern, category-tag]
related:
  - "[[source-decision-or-project]]"
  - "[[related-pattern]]"
---

# [Pattern Name]

## Trigger Condition
[Specific, measurable conditions under which this pattern applies]
- Condition 1: [metric or situation]
- Condition 2: [metric or situation]
- Context: [when this is relevant -- client type, account size, campaign phase]

## Recommended Action
[What to do when the trigger conditions are met]
1. [Step 1]
2. [Step 2]
3. [Expected timeline for results]

## Anti-Pattern (What NOT to Do)
[If applicable -- the action that was tried and failed under similar conditions]

## Evidence
| Source | Client | Date | Outcome | Score |
|--------|--------|------|---------|-------|
| [[decision-link]] | [client] | YYYY-MM-DD | [improved/worsened/neutral] | [4D score] |

**Total evidence points:** [count]
**Success rate:** [X%]

## Confidence Rationale
[Why the confidence level is set where it is. What would raise or lower it.]
- Single data point: confidence capped at 0.5
- 2-3 corroborating points: 0.5-0.7
- 4+ corroborating points: 0.7-0.9
- Cross-client validation: 0.9+

## Related Patterns
- [[related-pattern-1]] -- [how they relate]
```

## Output Format

### Patterns Extracted

**Scope:** [client-name or "all clients"]
**Decisions analyzed:** [count]

#### New Patterns Created
| Pattern | Type | Confidence | Evidence Points |
|---------|------|------------|-----------------|
| [[pattern-name]] | [success/anti/detection] | [0.0-1.0] | [count] |

#### Existing Patterns Updated
| Pattern | New Evidence | Updated Confidence |
|---------|-------------|--------------------|
| [[pattern-name]] | [[source]] | [old -> new] |

#### Duplicates Skipped
[Patterns that were candidates but matched existing ones exactly]

### Analysis Summary
- Decisions analyzed: [count]
- Validated (improved): [count]
- Failed (worsened): [count]
- Neutral: [count]
- Anomalies reviewed: [count]
- New patterns: [count]
- Updated patterns: [count]

## Rules
- Never fabricate evidence. Only extract patterns from actual vault data.
- Minimum evidence threshold: at least 1 decision or anomaly with a clear outcome. Patterns with a single data point get confidence capped at 0.5.
- Anti-patterns are as valuable as success patterns. Do not skip failures.
- When updating existing patterns, never reduce confidence without clear counter-evidence.
- Do not extract patterns from decisions that have not been scored yet. The 4D score is the quality signal.
- Always cross-reference with `vault/_agency/lessons/` to avoid patterns that contradict established agency knowledge.
- Keep pattern names descriptive and searchable. "cpa-spike-response-during-scaling" not "pattern-47".
- Never auto-save decisions or lessons. Patterns are a separate type and can be auto-saved.
