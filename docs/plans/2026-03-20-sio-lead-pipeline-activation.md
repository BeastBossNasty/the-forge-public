# SIO Lead Pipeline Activation

**Date:** 2026-03-20
**Status:** Approved
**Scope:** Get Meta leads flowing into SIO dashboard and processed by The Forge intelligence pipeline. Three-phase rollout: local poller now, Railway worker soon, webhook fix later.

---

## Problem

Leads are appearing in the Meta ad account but not populating in the SIO dashboard. Root causes:
1. The lead_poller.py exists but is not running anywhere -- no scheduled task, no Procfile entry, nothing starts it
2. The Forge integration endpoints are committed to the SIO repo but not yet deployed to production
3. The /process-lead skill exists but nothing triggers it after leads arrive
4. Production .env still has placeholder LLM keys and auto-pipeline disabled

## Solution

### Phase 1: Local Poller + Forge Intelligence (Now)

- Windows Scheduled Task runs `lead_poller.py --daemon` on login
- Poller checks Meta Graph API every 10 minutes for new leads
- New leads pushed to SIO production via HTTPS
- Each new lead triggers The Forge's `/process-lead` skill
- Results (qualification, research report, email draft) pushed back to SIO
- SIO strips LLM keys -- The Forge is the only intelligence engine

### Phase 2: Railway Worker (Soon)

- Add `worker: python lead_poller.py --daemon` to Procfile
- Poller runs 24/7 on Railway regardless of Jake's machine
- Forge intelligence still runs locally when machine is on
- Leads always flow into SIO even when Forge is offline

### Phase 3: Webhook Fix (Later)

- Requires Meta BM restructure to be complete
- Subscribe app to correct page (Voltage Search Media, 135109126842671) with HTTPS
- Real-time lead delivery replaces 10-minute polling
- Poller becomes a backup/catchall

## Architecture

```
YOUR MACHINE (The Forge)
  Windows Scheduled Task (on login)
    lead_poller.py --daemon
      Every 10 min: GET Meta Graph API
        /act_{id}/ads -> /ads/{id}/leads
      New leads -> POST to SIO /api/leads
      Trigger /process-lead for each new lead
        Qualify (Hot/Warm/Cold/Disqualify)
        Scouter (web search, vault, Krisp)
        Ghostwriter (brand voice, patterns)
      Push results back to SIO
        POST /api/leads/{id}/report
        POST /api/leads/{id}/draft
      Check /api/processing-queue
        Handle Mark's manual button clicks

RAILWAY (SIO Production)
  dashboard_server.py (FastAPI)
    Existing: leads CRUD, auth, activity log
    NEW: POST /api/leads/{id}/report
    NEW: POST /api/leads/{id}/draft
    NEW: GET/POST /api/processing-queue
    NEW: GET /api/learning-snapshot
    REWIRED: scout/ghostwrite buttons -> queue
  database (SQLite)
    Existing: leads, scouter_reports, drafts
    NEW: processing_queue table
    NEW: qualification columns on leads
  NO LLM KEYS. No Scouter/Ghostwriter runs here.
```

## What Needs to Happen

### Forge Side (This Repo)
1. Update lead_poller.py to trigger /process-lead after pushing new leads
2. Set DASHBOARD_URL to production (https://your-sio-instance.example.com)
3. Create Windows Scheduled Task for lead_poller.py --daemon
4. Test poller -> SIO -> /process-lead -> results pushed back

### SIO Side (Chris Deploys)
1. Pull latest from main (Forge integration commits already landed)
2. Restart server (database migrations auto-run)
3. Update .env.local: strip LLM keys, set AUTO_SCOUTER_MODE=none, AUTO_GHOSTWRITER=false
4. Verify new endpoints respond

### What's Already Done
- SIO repo: processing_queue table, Forge endpoints, button rewire, poller fixes (6 commits)
- Forge repo: sio_client.py, /process-lead SKILL.md, design docs
- Lead poller: pagination, paused ads, transient failure retry

## Deployment Note for Chris

Pull latest main. Restart. Update .env.local:
- GEMINI_API_KEY and CLAUDE_API_KEY can be empty or removed
- AUTO_SCOUTER_MODE=none
- AUTO_GHOSTWRITER=false
- Everything else stays the same

No new dependencies. Database migrations happen automatically on startup.

## Success Criteria

- [ ] Lead poller runs automatically on Jake's machine login
- [ ] New Meta leads appear in SIO dashboard within 10 minutes
- [ ] /process-lead qualifies, researches, and drafts for each lead
- [ ] Reports and drafts visible in SIO dashboard for Mark's review
- [ ] Processing queue works (Mark clicks button -> Forge picks up)
- [ ] No LLM keys needed on SIO production server
