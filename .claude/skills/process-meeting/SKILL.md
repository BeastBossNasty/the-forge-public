---
name: process-meeting
description: Extract structured information from a meeting transcript or notes. Creates meeting note, decision notes, and optionally tickets for action items.
---

# Process Meeting

## Purpose
Extract structured information from a meeting transcript or notes.

## Steps

1. Identify the client from the command argument. If not provided, ask which client.
2. **Check for Krisp-sourced notes first:**
   - Run the krisp-sync skill (`.claude/skills/krisp-sync/SKILL.md`) to pull any new meetings from Krisp MCP
   - Look in `vault/_clients/[client]/meetings/` for recent notes with `source: krisp-mcp` or `source: krisp-webhook`
   - If found, present them and ask which one to process (or process the most recent)
   - For Krisp-sourced notes: skip steps 3-4 (extraction already done). Go directly to step 5 using the existing ⚠️ flagged decisions and action items.
   - Also check `vault/_forge/krisp-inbox/unclassified/` for meetings that might belong to this client
3. If no Krisp note, read the transcript or notes provided by Jake (pasted in conversation or pointed to a file).
4. Extract:
   - Decisions made
   - Action items with owners and due dates
   - Key insights or discussion points
   - Follow-up dates
5. Create a meeting note in `vault/_clients/[client]/meetings/` with filename `YYYY-MM-DD-meeting-topic.md` (skip if Krisp note already exists)
6. For each decision extracted (or each ⚠️ flagged decision in Krisp notes): walk Jake through formalizing as a separate decision note in `decisions/` (follow the save-decision skill format). Remove ⚠️ marker once reviewed.
7. For each action item (or each ⚠️ flagged action item in Krisp notes): ask Jake if a ticket should be created in `tickets/`. Remove ⚠️ marker once reviewed.
8. Link everything together with `[[wikilinks]]`
9. Update the meeting note status to reflect that it has been reviewed (remove "Pending Review" headers)

## Meeting Note Format

```markdown
---
type: meeting
client: [client-slug]
date: YYYY-MM-DD
time: "HH:MM"
status: active
source: meeting-processor
importance: medium
tags: [meeting]
related:
  - "[[decision-note]]"
  - "[[ticket-note]]"
---

# [Meeting title / topic]

## Attendees
[List of attendees]

## Key Decisions
[Decisions made -- each also saved as a separate decision note]

## Action Items
- [ ] [Action item] -- Owner: [name] -- Due: [date]

## Notes
[Any other important context or discussion points]
```

## Rules
- Every decision gets its own decision note, not just a line in the meeting note.
- Action items need owners and due dates. Ask Jake if not clear from the transcript.
- Link all created notes back to the meeting note and to each other.
- Ask before creating tickets for action items (don't auto-create).

## Disambiguation: Separate Distinct Asks

When extracting decisions, action items, or stakeholder requests from a transcript, be extremely careful to distinguish between items that sound related but are actually separate in scope, timeline, or audience. A single conversation can contain multiple distinct asks that must NOT be merged into one.

**Red flags that two things are being conflated:**
- Different timelines ("for Monday" vs "later next week" vs "eventually")
- Different scopes (format change for existing meetings vs entirely new deliverable)
- Different audiences (internal team process vs external client presentation)
- A speaker pivots mid-conversation from one topic to another
- One ask is incremental (tweak how we do X) while the other is transformational (build something new)

**How to handle it:**
- Write each ask as its own bullet under Decisions or Action Items with its own scope, timeline, and owner
- If unsure whether two things are the same ask or different asks, default to splitting them and confirming with Jake
- Include enough context per item that someone reading just that bullet understands what it is without needing the other items for context
- When quoting or paraphrasing what a stakeholder requested, preserve the distinction they made -- don't summarize two requests into one sentence
