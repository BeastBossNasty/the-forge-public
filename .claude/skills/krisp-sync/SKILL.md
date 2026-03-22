---
name: krisp-sync
description: Sync recent meetings from Krisp into the vault via MCP. Classifies by client, writes meeting notes, flags decisions and action items for review.
---

# Krisp Sync

## Purpose
Pull recent meetings from Krisp via the Krisp MCP server, classify them by client, and write meeting notes to the vault. This ensures every meeting is captured in The Forge's contextual memory without manual effort.

## Steps

1. **Query Krisp MCP for recent meetings:**
   - Use Krisp MCP tools to search for meetings from the last 7 days (or since the last sync)
   - Pull meeting list with titles, dates, attendees, and IDs

2. **Deduplicate against vault:**
   - For each meeting, search the vault for an existing note containing the Krisp Meeting ID
   - Use Grep to check across all `meetings/` folders and `vault/_forge/krisp-inbox/`
   - Skip any meeting already captured

3. **For each new meeting, pull full details:**
   - Use Krisp MCP to get the full transcript, action items, and key points
   - Collect: title, duration, speakers/attendees, transcript, action items, key points

4. **Classify by client:**
   - Read `scripts/krisp-config.json` for stakeholder mappings, AM routing, client aliases
   - Apply classification priority chain:
     0. **Special routing check** (1.0 confidence): Before standard classification, check `specialRouting` rules in config. If speakers exactly match a special route (e.g., Jake+Mike Z only -> AI Bro Time), route to that path. Tags should include the route name (e.g., `ai-bro-time`).
     1. **Stakeholder match** (0.95 confidence): Check speaker first names against `stakeholders` in config. If a speaker has a single client, route there.
     2. **Multi-client stakeholder disambiguation** (0.85): Check title keywords and co-attendees per the stakeholder's `disambiguate` rules.
     3. **AM-based routing** (0.80): Check if a Voltage AM is present, use their client list and disambiguation rules.
     4. **Internal-only detection** (0.80): If ALL speakers are Voltage team and no client stakeholders, route to `vault/_agency/meetings/`.
     5. **Title keyword matching** (0.70): Check meeting title against `clientAliases` in config.
     6. **Unclassified** (0.0): Route to `vault/_forge/krisp-inbox/unclassified/`
   - Excluded attendees (Jake) are removed before classification
   - Floater attendees (John) are removed before classification but kept in attendee list
   - Resolve aliases (liz -> elizabeth, kev -> kevin, etc.) from config

5. **Write meeting note to vault:**
   - Use this format:

```markdown
---
type: meeting
client: [client-slug]
date: YYYY-MM-DD
time: "HH:MM"
status: active
source: krisp-mcp
confidence: [classification confidence]
importance: medium
tags: [meeting, auto-processed]
related:
  - "[[stakeholder-wikilink]]"
---

# [Meeting Title]

## Meeting Info
- **Duration:** [duration]
- **Attendees:** [speaker names]
- **Classification:** [client] ([reason])
- **Krisp Meeting ID:** [id]

## Summary
[Krisp AI summary if available, otherwise placeholder for /process-meeting]

## Decisions (Pending Review)
[Flag any key points that sound like decisions with ⚠️]

## Action Items (Pending Review)
[List action items from Krisp with ⚠️ flags]
- [ ] ⚠️ [action] -- Owner: [name] -- Due: [date]

## Transcript
[Full transcript with speaker attribution]
```

   - Save to `vault/_clients/[client]/meetings/YYYY-MM-DD-[slug].md`
   - Internal meetings go to `vault/_agency/meetings/`
   - Unclassified meetings go to `vault/_forge/krisp-inbox/unclassified/`
   - If file already exists for that date+slug, append `-2`, `-3`, etc.

6. **Log processing:**
   - Append to `vault/_forge/learnings/YYYY-MM-DD-krisp-processing.md`
   - Format: `- **HH:MM** | Client: [client] | Confidence: [score] | Reason: [reason] | Note: [path]`

## Output Format

### Krisp Sync Results
- Meetings found in Krisp: [count]
- Already in vault (skipped): [count]
- New meetings synced: [count]

### Synced Meetings
| Meeting | Client | Confidence | Flags |
|---------|--------|------------|-------|
| [title] | [client] | [score] | [decisions/actions pending] |

### Unclassified
[List any meetings that couldn't be routed, with suggested clients]

### Saved to Vault
[List of file paths written]

## Rules
- Never auto-create decision notes or tickets. Only flag with ⚠️ for human review.
- Never overwrite existing meeting notes. Deduplicate by Krisp Meeting ID.
- Use `source: krisp-mcp` in frontmatter (not `krisp-webhook`).
- Keep client data isolated -- never write a meeting to the wrong client folder.
- If Krisp MCP is unavailable (not connected, OAuth expired), report the error and suggest running `/mcp` to reconnect.
- Decision/action item detection heuristics: flag text containing "decided", "agreed", "will", "going to", "approved", "confirmed" as potential decisions.
