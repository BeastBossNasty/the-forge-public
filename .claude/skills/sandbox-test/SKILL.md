---
name: sandbox-test
description: Targeted testing of individual skills against the sandbox client. Generates test scenarios, runs the skill, grades results (PASS/PARTIAL/FAIL), verifies vault modifications, and cleans up test data.
---

# Sandbox Test

## Purpose
Test a specific skill in isolation against the sandbox client. Unlike `/regression-test` which runs every skill, this does deep targeted testing of a single skill -- generating appropriate test scenarios, verifying outputs against specific criteria, and checking vault modifications for correctness.

## When to Run
- After modifying an existing skill to verify it still works
- When testing a new skill before adding it to the regression suite
- During `/self-improve` to validate skills flagged for review
- Manually via `/sandbox-test [skill-name]`

## Input
- **skill** (required): A skill name (e.g., `extract-patterns`) matching a folder in `.claude/skills/`
- **scenarios** (optional): Specific test scenarios to run. If omitted, the skill auto-generates appropriate scenarios.

## Steps

1. **Locate the skill:**
   - Check `.claude/skills/[skill-name]/SKILL.md`
   - Read the skill's SKILL.md completely to understand its purpose, inputs, outputs, and rules

2. **Pre-flight: snapshot sandbox state:**
   - Read `vault/_clients/_sandbox/_INDEX.md`
   - List all files in the sandbox client folder recursively
   - Record file names, sizes, and modification dates
   - This is the baseline for cleanup verification later

3. **Generate test scenarios:**
   - Based on the skill's purpose and task type, generate appropriate test scenarios
   - Each scenario needs:
     - **Name:** descriptive identifier
     - **Input data:** what to feed the skill (client name, arguments, context)
     - **Expected behavior:** what the skill should do
     - **Pass criteria:** specific, checkable conditions for success
     - **Vault expectations:** what files should be created/modified and in what format

   **Scenario generation rules by skill type:**

   - **Read-only skills** (briefing, reflect, check-tickets):
     - Test with existing sandbox data
     - Verify output mentions expected sandbox data points
     - Verify no files are modified

   - **Write skills** (save-decision, create-ticket):
     - Provide mock input data
     - Verify the created file has correct frontmatter and format
     - Verify the file is in the correct folder
     - Verify wikilinks are properly formatted

   - **Analysis skills** (performance-review, analyze-rulesets):
     - Test with sandbox benchmarks and decisions
     - Verify output references correct data
     - Verify analysis covers required dimensions

   - **Self-improvement skills** (self-improve, capability-sprint):
     - Test against the sandbox and forge structure
     - Verify proposals go to improvement-queue
     - Verify no unauthorized modifications

   - **Pattern/archive skills** (extract-patterns):
     - Provide mock project data in sandbox
     - Verify output format matches schema
     - Verify deduplication logic works

4. **Set up test fixtures:**
   - For skills that need specific input data, create temporary test files in the sandbox:
     - Prefix all test files with `_test-` for easy identification
     - Place them in the appropriate sandbox subfolder
     - Use realistic but clearly fake data (e.g., "Test Client Corp", "$999.99 test budget")
   - Record all fixtures created for cleanup

5. **Run each scenario:**
   For each test scenario:
   a. Read the skill's SKILL.md instructions
   b. Execute the skill with the scenario's input data, following the skill's steps against the sandbox client
   c. Capture the output
   d. Do NOT proceed to the next scenario until the current one is fully evaluated

6. **Grade each scenario:**
   Apply the pass criteria and assign a grade:

   - **PASS:** All pass criteria met. Output is correct, complete, and well-formatted. Vault modifications (if any) match expected format with valid frontmatter.
   - **PARTIAL:** Most pass criteria met but with issues. Examples:
     - Output is correct but missing a section
     - Vault file created but frontmatter has minor issues
     - Analysis is sound but misses one data point
   - **FAIL:** Critical criteria not met. Examples:
     - Skill errors out or produces no output
     - Vault file created in wrong location or with wrong format
     - Output contains hallucinated data
     - Safety rules violated (auto-saved when it should not have)

7. **Verify vault modifications:**
   For skills that write to the vault:
   - Check that created files exist in the correct location
   - Validate YAML frontmatter: all required fields present, correct types, valid values
   - Check that `type:` matches the expected note type
   - Check that `date:` is a valid date
   - Check that `status:` is a valid status value
   - Check that wikilinks are properly formatted
   - Verify no files outside the sandbox were modified

8. **Run Codex review on test artifacts:**
   After the skill runs its scenarios, if any files were created during the test:
   - Run `codex review` on the created files to check for quality issues
   - Log any Codex findings in the test report
   - This catches formatting, data accuracy, and structural problems the grading might miss

9. **Handle skills that need live API data:**
   Some skills require live data (Meta Ads, email, etc.). For these:
   - **Mock strategy:** If the skill reads data from an API, substitute with a note: "MOCK: Live API data not available in sandbox. Testing vault-side logic only."
   - **Skip strategy:** If the skill's core logic depends entirely on live data, mark the scenario as `SKIPPED -- requires live API` and note what would need to be tested manually
   - Never make actual API calls during sandbox testing unless explicitly authorized

10. **Clean up all test data:**
    - Delete all files prefixed with `_test-` from the sandbox
    - Delete any other files created during testing
    - Compare the sandbox file listing against the pre-flight baseline
    - Verify the sandbox is in the exact same state as before testing
    - If cleanup fails, log what could not be cleaned and flag for manual review

11. **Generate test report:**
    - Compile results into the structured format below
    - Save to `vault/_forge/learnings/YYYY-MM-DD-sandbox-test-[skill-name].md`

## Output Format

### Sandbox Test Report: [skill-name]

**Skill:** [skill name]
**Date:** YYYY-MM-DD
**Sandbox baseline files:** [count]

#### Scenario Results

| # | Scenario | Grade | Notes |
|---|----------|-------|-------|
| 1 | [name] | PASS/PARTIAL/FAIL | [brief explanation] |
| 2 | [name] | PASS/PARTIAL/FAIL | [brief explanation] |
| 3 | [name] | PASS/PARTIAL/FAIL | [brief explanation] |

#### Overall Grade: [PASS / PARTIAL / FAIL]

#### Detailed Results

##### Scenario 1: [name]
**Input:** [what was provided]
**Expected:** [what should happen]
**Actual:** [what happened]
**Vault changes:** [files created/modified, or "none"]
**Codex findings:** [any issues found by Codex review, or "none"]
**Grade:** [PASS/PARTIAL/FAIL]
**Details:** [specific notes on what worked and what did not]

[Repeat for each scenario]

#### Vault Integrity Check
- Files created during test: [count]
- Files cleaned up: [count]
- Sandbox restored to baseline: [YES/NO]
- Orphaned test files: [list, if any]

#### Recommendations
- [What needs to change if the skill did not fully pass]
- [Specific line items for revision if PARTIAL or FAIL]

## Rules
- Never run sandbox tests against real client data. Always use `vault/_clients/_sandbox/`.
- Always snapshot the sandbox state before testing and verify restoration after.
- Always clean up test data. The sandbox must be identical before and after.
- Never make live API calls during sandbox testing unless explicitly authorized by Jake.
- If a skill fails, do not attempt to fix it during the test run. Log the failure and move on.
- Grade honestly. A skill that produces plausible but slightly wrong output is PARTIAL, not PASS.
- Every test file created in the sandbox must be prefixed with `_test-` for easy identification and cleanup.
- Test at least 3 scenarios per skill. If fewer are specified, generate additional ones.
- If a skill modifies vault structure (creates folders, updates indexes), verify those changes match The Forge's conventions.
- Log all results even if every scenario passes. The test history is valuable data.
