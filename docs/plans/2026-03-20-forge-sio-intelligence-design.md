# Forge-Powered SIO Lead Intelligence

**Date:** 2026-03-20
**Status:** Approved
**Scope:** Replace SIO's internal LLM intelligence (Scouter, Ghostwriter) with The Forge as the sole intelligence engine. SIO becomes a pure CRM/dashboard.

---

## Problem

SIO has its own Scouter (Gemini Flash) and Ghostwriter (Claude/Gemini) running on the production server. This creates five problems:

1. **API keys must be deployed on Chris's server** -- currently broken (Gemini key is still a placeholder, Claude key is empty)
2. **SIO's research is shallow** -- homepage scrape truncated to 3000 chars, generic prompt, no business context
3. **No Voltage context** -- SIO knows nothing about Voltage's services, brand voice, client roster, or past patterns
4. **Two disconnected intelligence systems** -- The Forge learns and improves; SIO's LLM code is static
5. **Model lock-in** -- SIO is hardcoded to Gemini 2.5 Flash/Pro; The Forge uses whatever is best

## Solution

The Forge becomes the brain. SIO becomes the body (database + dashboard + approval queue).

## Architecture

```
THE FORGE (Local)
  Lead Poller (every 10 min)
    -> Polls Meta via /ads/{ad_id}/leads
    -> Pushes new leads to SIO API
    -> Triggers /process-lead skill for each new lead
    -> Checks SIO /api/processing-queue for manual requests

  /process-lead skill
    -> Fetches lead from SIO
    -> Lead Qualification (Hot/Warm/Cold/Disqualify)
    -> Scouter Phase (web search + vault context + Krisp history)
    -> Ghostwriter Phase (brand voice + past patterns + research findings)
    -> Pushes results back to SIO via new API endpoints
    -> Logs to vault

SIO DASHBOARD (your-sio-instance.example.com)
  Database (SQLite) -- leads, reports, drafts, signals, outcomes
  Dashboard UI (React) -- Mark's approval queue, pipeline view
  API -- CRUD + new endpoints for Forge to push results
  No LLM keys, no Scouter code, no Ghostwriter code active
```

## New Forge Skill: /process-lead

### Trigger
- Automatic: Lead poller finds new leads
- Manual: `/process-lead [lead-id]` or `/process-lead all-new`
- Dashboard: Mark clicks "Run Scouter" or "Run Ghostwriter" button -> queued for Forge

### Execution Flow

1. **Fetch lead** from SIO API (GET /api/leads/{id})
2. **Lead Qualification** (quick pass/fail)
   - Hot: Real company, clear B2B fit, decision-maker title
   - Warm: Real company but vague title or unclear fit
   - Cold: Individual/freelancer, very small, unclear intent
   - Disqualify: spam, test, retired, competitors
   - If Disqualified: update SIO status, log reason, stop
3. **Scouter Phase** (research subagent)
   - Web search company name + person name
   - Find and analyze their website (full, not 3000-char truncation)
   - Check Meta Ad Library for existing ad activity
   - Identify competitors, marketing gaps, budget signals
   - Check Krisp meetings for any mentions of this lead/company
   - Cross-reference vault for existing relationships
   - Push structured report to SIO via POST /api/leads/{id}/report
   - SIO status -> "Researched"
4. **Ghostwriter Phase** (drafting subagent)
   - Read Scouter report
   - Pull Voltage brand voice from vault
   - Pull learning snapshot from SIO (win/loss patterns)
   - Draft personalized outreach email (no em dashes, plain English, confident)
   - Push draft to SIO via POST /api/leads/{id}/draft
   - SIO status -> "Drafted"
5. **Log** to vault/_forge/learnings/YYYY-MM-DD-lead-processing.md

### Why This Is Better

| SIO Scouter (Current) | Forge Scouter (New) |
|---|---|
| Scrapes homepage, truncates to 3000 chars | Full web search + multi-page analysis |
| Generic "find competitors" prompt | Informed by Voltage's client roster and industry knowledge |
| No context about Voltage's services | Knows exactly what Voltage offers, can match to gaps |
| No meeting history | Checks Krisp for mentions of this lead/company |
| Gemini Flash only | Claude Code with full research capabilities |
| 15-second timeout, single page | Thorough research, multiple sources |

## SIO API Changes

### New Endpoints

**POST /api/leads/{lead_id}/report** -- Accept Scouter report from Forge
```json
{
  "homepage_text": "...",
  "competitors": ["Comp1", "Comp2", "Comp3"],
  "marketing_gaps": "Full analysis markdown...",
  "raw_llm_output": "Original Forge output...",
  "qualification": "hot",
  "qualification_reason": "B2B company running Meta ads, VP Marketing title"
}
```
- Inserts into existing scouter_reports table
- Updates lead status to "Researched"
- Logs activity as performed_by: "Forge Scouter"

**POST /api/leads/{lead_id}/draft** -- Accept Ghostwriter draft from Forge
```json
{
  "subject_line": "...",
  "body": "...",
  "service_tier": "B"
}
```
- Inserts into existing drafted_emails table
- Updates lead status to "Drafted"
- Logs activity as performed_by: "Forge Ghostwriter"

**GET /api/learning-snapshot** -- Expose learning data for Forge
- Routes existing build_learning_snapshot() function
- No new logic needed

**GET /api/processing-queue** -- Queue for dashboard button clicks
- Returns pending processing requests

**POST /api/processing-queue** -- Add to queue (replaces old Scouter/Ghostwriter launch)
- Dashboard buttons write here instead of launching local LLM jobs

**PATCH /api/processing-queue/{id}** -- Mark queue item as done
- Forge marks items complete after processing

### Database Changes

**New table: processing_queue**
- id, lead_id, request_type (scout/ghostwrite/full), requested_at, status (queued/processing/done), completed_at

**New columns on leads table**
- qualification (text, nullable): hot/warm/cold/disqualify
- qualification_reason (text, nullable)

### Dashboard Button Rewire

Current: "Run Scouter" -> launches Gemini internally -> result in ~15 seconds
New: "Run Scouter" -> inserts into processing_queue -> Forge picks up within 10 min -> result pushed back

UI shows "Queued for Forge processing..." with timestamp until result arrives.

## Lead Poller Updates

The existing lead_poller.py (already pushed to SIO repo) gets upgraded:

1. After pushing a new lead to SIO: trigger /process-lead skill
2. Also check /api/processing-queue for manual button clicks
3. Process queued requests through the same /process-lead skill
4. Log all activity to vault

## What Gets Removed from SIO (Eventually)

- Gemini API key requirement
- Claude API key requirement
- Scouter internal LLM calls (scouter.py stays but goes unused)
- Ghostwriter internal LLM calls (ghostwriter.py stays but goes unused)
- Operator agent (operator_agent.py -- Gemini chat in drawer)
- LLM provider routing (llm_provider.py)

Phase 1: Add new endpoints, rewire buttons, deploy. Old code stays but is inactive.
Phase 2: Clean removal of dead code (future cleanup).

## Files to Create/Modify

### The Forge (this repo)
- NEW: .claude/skills/process-lead/SKILL.md
- NEW: scripts/sio_client.py (SIO API client for the Forge)
- MODIFY: lead_poller.py (add /process-lead trigger + queue checking)

### SIO Repo (github.com/BeastBossNasty/Voltage-SIO)
- MODIFY: dashboard_server.py (add 4 new endpoints, rewire scout/ghostwrite)
- MODIFY: database.py (add processing_queue table, qualification columns)
- MODIFY: config.py (make LLM keys optional, add FORGE_MODE flag)
- MODIFY: frontend/src/App.tsx (update button behavior + queue status display)

## Security

- Forge authenticates to SIO via existing password-based session auth
- No new credentials needed
- SIO server needs no API keys for LLM providers
- All intelligence runs locally in The Forge
