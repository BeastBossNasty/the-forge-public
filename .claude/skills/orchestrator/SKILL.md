---
name: orchestrator
description: Decompose complex multi-step goals into phased work with dependencies, quality gates, and failure handling. Manages the full lifecycle of a project from goal to completion.
---

# Orchestrator

## Purpose
Accept a complex goal, break it into phased work, create tickets, execute tasks through the appropriate skills, enforce quality gates between phases, and handle failures. This is the composition layer that turns independent skills into coordinated project delivery.

## When to Use
- A task requires multiple skills executed in sequence
- Work has dependencies (task B cannot start until task A is done)
- Quality verification is needed between stages
- A project needs to be planned and tracked end-to-end

## Inputs

| Parameter | Required | Description |
|-----------|----------|-------------|
| goal | yes | Plain-English description of what needs to be accomplished |
| client | yes | Client slug (folder name in `vault/_clients/`) |
| max_iterations | no | Safety cap on orchestrator loops. Default: 15. |
| project_file | no | Path to an existing project plan to resume. If omitted, a new plan is created. |

## Outputs
- A project plan file in `vault/_clients/[client]/projects/`
- Tickets in `vault/_clients/[client]/tickets/` for every task
- Timestamped progress notes in the project file
- A completion summary or escalation handoff on exit

---

## Step 1: Initialize

1. Read the goal and client. Confirm the client folder exists at `vault/_clients/[client]/`.
2. If `project_file` is provided, read it and skip to Step 3 (Resume).
3. Get the current timestamp in local time. Use `date +"%Y-%m-%dT%H:%M"` in bash, or `Get-Date -Format "yyyy-MM-ddTHH:mm"` in PowerShell -- whichever shell is available. Always use local time, never UTC.

## Step 2: Goal Decomposition

Break the goal into phases. Each phase groups tasks that can run in parallel but that collectively must complete before the next phase starts.

### 2a: Identify Work Items
Analyze the goal and list every discrete task. For each task, determine:
- A short title
- Which skill handles it (map to an existing skill in `.claude/skills/`, or flag as `manual` if no skill fits)
- What it depends on (other tasks that must complete first)
- Estimated complexity: `trivial` (minutes), `standard` (under an hour), `deep` (hours+)

### 2b: Assign Phases
Group tasks into phases using these rules:
- **Phase 1** contains all tasks with no dependencies.
- **Phase N** contains tasks whose dependencies are all in phases < N.
- Tasks within the same phase have no dependencies on each other and can execute in any order.
- Maximum 5 phases. If decomposition would exceed 5, consolidate related tasks.

### 2c: Define Exit Criteria and Quality Gates
For each phase, write:
- **Exit criteria:** Specific, checkable conditions. "All tickets in Phase N are closed" is necessary but not sufficient -- also state what must be true about the outputs (e.g., "landing page renders without errors", "all tests pass", "copy matches brand voice").
- **Quality gate:** How to verify the exit criteria. Reference a specific skill when possible (e.g., "run code-review skill on the output", "run sandbox-test against sandbox").

### 2d: Create the Project Plan
Use the template at `vault/_templates/project/project-plan.md`. Fill in:
- `client`, `date`, `status: active`, `source: orchestrator`
- Goal, all phases with their tasks, exit criteria, and quality gates
- Save to `vault/_clients/[client]/projects/YYYY-MM-DD-[slugified-goal].md`

### 2e: Create Tickets
For each task in the plan, create the ticket file directly (do not invoke the slash command):
- Title: the task title
- Description: what needs to be done, referencing the project plan
- Acceptance criteria: mapped from the task's completion conditions
- Priority: `high` for Phase 1 tasks, `medium` for later phases
- Status: `open` for Phase 1 tasks, `pending` for later phases (they cannot start yet)
- Tags: include `orchestrated`, `phase-N`
- Related: link to the project plan file
- Save to `vault/_clients/[client]/tickets/YYYY-MM-DD-[task-slug].md`

Record every ticket path in the project plan's phase table.

## Step 3: Execution Loop

Initialize a counter: `iteration = 0`.

### 3a: Assess
1. Read the project plan file.
2. Read all tickets linked in the plan.
3. Determine the current phase (the lowest-numbered phase that is not yet `complete`).
4. Identify executable work: tickets in the current phase with `status: open` and no unresolved blockers.

### 3b: Execute
For each executable ticket (process one at a time to maintain context):
1. **Budget check:** If the project has budget fields in frontmatter, check spend against allocation using the budget-check pattern. If red, stop and flag.
2. **Run the skill:** Read the ticket's mapped skill. Execute it with the ticket's context.
   - If the skill is a known skill (exists in `.claude/skills/`), follow its SKILL.md instructions.
   - If the skill is `manual` or unknown, delegate to the project-agent pattern: read the ticket, attempt the work directly, note what was done.
3. **Record results:** Add a timestamped note to the ticket with what was done.
4. **Update status:**
   - If all acceptance criteria are met: set `status: closed`.
   - If partially done: set `status: in-progress`, note what remains.
   - If blocked: set `status: blocked`, note the blocker. Also add a timestamped note to the project plan so blocked tickets are visible in briefings and triage.

### 3c: Collect
After processing all executable tickets in this iteration:
1. Re-read all tickets for the current phase.
2. Count: closed, in-progress, blocked, open.
3. Update the project plan's Progress table for the current phase.

### 3d: Gate Check
If ALL tickets in the current phase are `closed`:
1. Run the phase's quality gate check:
   - Read the exit criteria from the project plan.
   - Verify each criterion. Use the specified verification method (run a skill, check a file, review output).
   - For each criterion, record: PASS or FAIL with evidence.
2. If all criteria PASS:
   - Mark the current phase as `complete` with a completion timestamp.
   - Advance to the next phase: set all `pending` tickets in the next phase to `open`.
   - Add a timestamped note to the project plan: "Phase N complete. Advancing to Phase N+1."
3. If any criterion FAILS:
   - Do NOT advance to the next phase.
   - For each failed criterion, create a remediation ticket in the current phase:
     - Title: "Fix: [what failed]"
     - Description: what the quality gate found, what needs to change
     - Status: `open`
     - Tags: `orchestrated`, `phase-N`, `remediation`
   - **Record remediation ticket paths in the project plan's phase table** so they are visible to the Assess step on the next iteration.
   - Add a timestamped note: "Phase N quality gate failed. Created remediation tickets."
   - The next iteration will pick up the remediation tickets.

### 3e: Loop or Finish
1. Increment `iteration`.
2. **Completion check:** If all phases are `complete`, go to Step 4 (Finalize).
3. **Deadlock check:** If no tickets changed status this iteration (nothing was closed, unblocked, or created), increment a `stall_counter`. If `stall_counter >= 3`, the project is deadlocked -- go to Step 5 (Escalate).
4. **Safety stop:** If `iteration >= max_iterations`, go to Step 5 (Escalate) with reason "safety stop -- max iterations reached".
5. If `stall_counter > 0` but < 3, add a warning note to the project plan.
6. Reset `stall_counter` if progress was made.
7. Return to Step 3a.

## Step 4: Finalize

The project is complete.

1. Set the project plan status to `complete`.
2. Add a completion summary to the project plan:
   ```
   ## Completion Summary
   - Completed: [timestamp]
   - Total iterations: [N]
   - Phases completed: [N/N]
   - Tickets closed: [N]
   - Remediation tickets created: [N]
   - Quality gates passed: [N/N]
   ```
3. Run score-decisions on any decisions made during the project.
4. Check if any lessons should be flagged for Jake (do NOT auto-save lessons).
5. Output the completion summary.

## Step 5: Escalate

The project is stuck or hit a safety limit.

1. Determine the reason: deadlock, safety stop, or budget exceeded.
2. Write a status summary to the project plan:
   ```
   ## Escalation -- [timestamp]
   **Reason:** [deadlock | safety-stop | budget-exceeded]
   **Current phase:** [N]
   **Blocked tickets:** [list with reasons]
   **Completed work:** [summary of what did finish]
   **Recommended action:** [what Jake should do]
   ```
3. Set the project plan status to `blocked`.
4. Invoke the human-handoff skill pattern:
   - Create a handoff ticket explaining the situation
   - Send email notification to Jake
   - Include all context needed to resume
5. Exit the orchestrator.

---

## Integration Points

| System | How the Orchestrator Uses It |
|--------|------------------------------|
| create-ticket | Creates tickets for every task in the plan (file creation, not slash command) |
| check-tickets | Reads ticket status during the Assess step |
| budget-check | Checks spend before executing costly tasks |
| human-handoff | Escalates when the project is deadlocked or over budget |
| score-decisions | Scores decisions made during the project on completion |
| project-agent | Handles individual task execution when no specific skill is mapped |
| code-review | Used as a quality gate for phases that produce code |
| regression-test | Used as a quality gate for phases that modify system behavior |

## Rules

1. **One phase at a time.** Never execute tickets from Phase N+1 while Phase N is incomplete.
2. **Quality gates are mandatory.** Never skip a gate check, even if all tickets closed cleanly.
3. **Never auto-save decisions or lessons.** Flag for Jake, per vault rules.
4. **Budget is a hard stop.** Red budget status blocks execution until Jake approves.
5. **Timestamps from the system clock.** Use `date +"%Y-%m-%dT%H:%M"` (bash) or `Get-Date -Format "yyyy-MM-ddTHH:mm"` (PowerShell) -- never infer or hardcode.
6. **Ticket status is the source of truth.** The orchestrator reads ticket files to determine state. It does not maintain a separate state machine.
7. **Remediation tickets live in the current phase.** They do not create a new phase.
8. **The orchestrator does not execute tasks directly.** It delegates to skills or the project-agent. It manages the plan, tickets, and gates.
9. **Maximum 5 phases.** If a goal is so complex it needs more, break it into multiple projects.
10. **Safety stop is non-negotiable.** The orchestrator exits after max_iterations without human override.
