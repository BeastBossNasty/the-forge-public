# Krisp Integration Design

**Date:** 2026-03-19
**Status:** Approved
**Author:** Jake + Claude

## Problem

Meeting notes are lost or require manual copy-pasting from Krisp into The Forge. Client calls with Bella Luna/HABA, Bowling, GGB, TruNiagen, and TBE go unrecorded in the vault. The friction of manual transcript handling means most meetings never get processed.

## Solution

Webhook-based pipeline that automatically receives Krisp transcripts, classifies them by client, writes meeting notes to the vault, and flags decisions/action items for human review.

## Architecture

```
Krisp Desktop App
    |
    v (HTTPS POST on meeting end)
Cloudflare Tunnel (stable public URL -> localhost:3847)
    |
    v
Webhook Listener (scripts/krisp-webhook.js, Express server)
    |
    +-- Raw payload saved to vault/_forge/krisp-inbox/
    |
    +-- Client Classifier
    |     1. Attendee names vs stakeholder lookup
    |     2. Meeting title keywords vs client aliases
    |     3. AM presence as secondary signal
    |     4. Fallback: vault/_forge/krisp-inbox/unclassified/
    |
    +-- Meeting Note Writer
    |     Creates vault/_clients/[client]/meetings/YYYY-MM-DD-topic.md
    |     Auto-summary, attendees, duration, classification confidence
    |
    +-- Flag Generator
          Extracts decisions and action items
          Marks as "Pending Review" with warning markers
          Does NOT auto-create decision notes or tickets
```

## Client Classification

### Stakeholder Routing Table

| Person | Routes to | Role |
|--------|-----------|------|
| Elizabeth | haba | Head of Marketing |
| CJ | bella-luna | Head of Bella Marketing |
| Savannah | bella-luna OR haba | Context-dependent |
| Ashley | bowling | Primary POC |
| David | bowling | Developer/creative (rare) |
| Lu | ggb | Only POC |
| Kevin | truniagen | Head of Growth |
| Angela | truniagen | Social/creative POC |
| Benjamin | truniagen | Search POC |
| Manny | truniagen | Returning |
| Marc | tbe | CEO |
| Jamil | tbe | All-purpose |
| Gianluca | tbe | Sales/creative |

### Voltage AM Routing (secondary signal)

| AM | Client(s) |
|----|-----------|
| Andrea | bowling |
| Charlie | truniagen, tbe (disambiguate by title/other attendees) |
| Lee | bella-luna, haba (disambiguate by title/other attendees) |
| John | any (floater, not useful for classification) |
| Jake | excluded (present in every meeting) |

### Internal-Only Detection

Mark (VP Sales), John (VP Client Relations), Christ (CTO), Charlie, Lee, Andrea -- if ONLY Voltage team members are present (no client names), route to `vault/_agency/meetings/`.

### Disambiguation Rules

- Charlie + Angela = truniagen
- Charlie + Marc/Jamil/Gianluca = tbe
- Charlie alone: check title for "niagen", "chromadex" (truniagen) or "tbe", "studio", "cycles" (tbe)
- Lee + Elizabeth = haba
- Lee + CJ = bella-luna
- Lee alone: check title, fallback to haba (parent)
- Savannah: check title for "bella" vs "haba", fallback to haba (parent)

### Config File

All name mappings and client aliases stored in `scripts/krisp-config.json`. Editable without touching code.

## Meeting Note Output Format

```markdown
---
type: meeting
client: [client-slug]
date: YYYY-MM-DD
time: "HH:MM"
status: active
source: krisp-webhook
confidence: 0.85
importance: medium
tags: [meeting, auto-processed]
related:
  - "[[stakeholder-link]]"
---

# [Meeting Title]

## Meeting Info
- **Duration:** X minutes
- **Attendees:** [names]
- **Classification:** [client] (matched: [reason])
- **Krisp Meeting ID:** [id]

## Summary
[Auto-generated 3-5 sentence summary]

## Decisions (Pending Review)
- warning Decided to [decision description]

## Action Items (Pending Review)
- [ ] warning [Action item] -- Owner: [name] -- Due: [date]

## Transcript
[Full transcript, or link to raw file]
```

## Infrastructure

### Webhook Listener
- `scripts/krisp-webhook.js` -- Express server on port 3847
- Single POST endpoint: `/webhook/krisp`
- Health check: `/health`
- Runs as background process via Windows Task Scheduler
- Logs to `vault/_forge/learnings/`

### Cloudflare Tunnel
- Free tier, stable URL
- Configured to forward to localhost:3847
- Runs as Windows service (starts on boot)
- Cloud migration: kill tunnel, point Krisp webhook to server endpoint directly

### Krisp Setup
- Krisp Settings > Integrations > Webhook > Connect
- Webhook URL: Cloudflare tunnel URL + /webhook/krisp
- Trigger events: transcript, notes, outline (all three)
- Requires Krisp Pro plan ($8/mo annual) for unlimited notes

## Integration with Existing Skills

### Updated Skills
- **`/briefing`** -- Surfaces new auto-processed meetings, flags pending reviews, mentions unclassified meetings
- **`/process-meeting`** -- Detects Krisp-sourced notes, skips extraction, walks through formalizing decisions and ticketing action items
- **`/check-inbox`** -- Also checks `vault/_forge/krisp-inbox/unclassified/` alongside Gmail
- **`/self-improve`** -- Audits Krisp processing: stale unclassified meetings, classification accuracy, listener uptime

### New Skill
- **`/krisp-status`** -- Health check: listener running, tunnel up, last meeting processed, unclassified count

## Auto-Save Rules (Consistent with Forge Design)

**Auto-save (no approval needed):**
- Raw webhook payloads to krisp-inbox/
- Meeting notes with summary to client meetings/
- Flagged decisions and action items (marked Pending Review)

**Never auto-save:**
- Decision notes (requires `/process-meeting` review)
- Tickets (requires explicit approval)
- Lessons (requires human judgment)

## Cloud Migration Path

1. Move `krisp-webhook.js` to cloud server (same code)
2. Kill Cloudflare tunnel
3. Point Krisp webhook URL to server endpoint
4. Optional: add authentication header for security
5. Processing logic unchanged

## Phase 2: WebSocket Awareness (Future)

Using `@krisp.ai/kr-local-monitoring` (MIT, npm package):
- Detect in-call state via local WebSocket (127.0.0.1:50190-50192)
- Trigger pre-meeting briefs ("You're about to talk to HABA -- here's their latest")
- Post-call prompts ("Call ended -- transcript arriving shortly")
- Not needed for v1, but architecture supports it

## Open Questions

1. **Webhook payload schema:** Not fully documented. Need to capture a test payload via webhook.site to nail down exact field names before building the parser.
2. **Transcript length:** Large meetings may produce very long transcripts. Need to decide on inline vs. separate file threshold (probably 500+ lines = separate raw file with link).
3. **Multiple meetings same day:** File naming needs deduplication. Use `YYYY-MM-DD-topic-1.md` pattern or include time in filename.
