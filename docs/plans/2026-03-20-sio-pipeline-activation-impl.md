# SIO Lead Pipeline Activation -- Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Get Meta leads flowing automatically into SIO and processed by The Forge's intelligence pipeline via a local Windows Scheduled Task.

**Architecture:** A local lead_poller.py runs as a Windows Scheduled Task on login, polling Meta every 10 minutes. New leads are pushed to SIO's API. After each push, the poller writes a trigger file that a Forge-side watcher script picks up and invokes `/process-lead`. The SIO backend (already deployed with Forge integration endpoints) receives qualification, research, and draft results back from The Forge.

**Tech Stack:** Python (lead poller), Windows Task Scheduler, Claude Code skills (Forge), Meta Graph API v19.0, SIO FastAPI backend

**Design Doc:** `docs/plans/2026-03-20-sio-lead-pipeline-activation.md`

---

## Status: What's Already Done

### SIO Repo (all committed, needs deploy)
- database.py: processing_queue table, qualification columns, external insert functions
- dashboard_server.py: POST /api/leads/{id}/report, POST /api/leads/{id}/draft, GET /api/learning-snapshot, processing queue CRUD, rewired scout/ghostwrite buttons
- frontend/src/App.tsx: buttons show "Queue for Forge" status
- lead_poller.py: pagination, paused ads, transient failure retry, processing queue check

### Forge Repo (committed)
- scripts/sio_client.py: Full SIO API client
- .claude/skills/process-lead/SKILL.md: Qualification + Scouter + Ghostwriter skill

### What's Missing
1. Poller doesn't trigger /process-lead after pushing leads
2. Poller DASHBOARD_URL defaults to localhost, needs to point to production
3. No .env.local in SIO repo for local poller config
4. No Windows Scheduled Task to run the poller
5. No end-to-end test

---

## Phase 1: Wire Up the Poller

### Task 1: Create .env.local for local poller execution

**Files:**
- Create: `C:\path\to\sio-project\.env.local`

**Step 1: Create the local env file**

This tells the poller to talk to production SIO and use the correct Meta token/account.

```env
# Local poller config -- points at production SIO
DASHBOARD_URL=https://your-sio-instance.example.com
APP_PASSWORD=<from .env.production>

# Meta API (copy values from .env.production)
META_ACCESS_TOKEN=<from .env.production>
AD_ACCOUNT_ID=<from .env.production>
META_PAGE_ID=<from .env.production>
```

**Step 2: Verify .env.local is in .gitignore**

Check that `.env.local` is already in `.gitignore`. If not, add it.

---

### Task 2: Test the poller can reach production SIO

**Files:**
- None (manual test)

**Step 1: Run the poller once manually**

```bash
cd C:\path\to\sio-project
python lead_poller.py
```

**Expected:** Poller authenticates with SIO, finds active ads, reports how many leads exist and how many are new. May import leads if there are new ones.

**If it fails:** Check the error. Common issues:
- "Failed to authenticate" -- SIO may not have the Forge endpoints deployed yet. Check if https://your-sio-instance.example.com/api/auth/login responds.
- "No active ads found" -- Token may be expired or account ID wrong.
- "Failed to fetch leads for ad" -- Token permission issue.

**Step 2: Verify leads appear in SIO dashboard**

Go to https://your-sio-instance.example.com and check if any new leads appeared.

---

### Task 3: Add /process-lead trigger to the poller

**Files:**
- Modify: `C:\path\to\sio-project\lead_poller.py`

**Step 1: Add a lead processing trigger mechanism**

After successfully pushing a lead to SIO, write the lead ID to a trigger file that The Forge can pick up. We use a file-based approach because the poller is a standalone Python script and can't invoke Claude Code skills directly.

Add after the imports (around line 22):

```python
# Forge integration -- write new lead IDs for /process-lead pickup
FORGE_TRIGGER_DIR = os.path.join(os.path.dirname(__file__), ".forge_queue")
```

Add a new function after `check_processing_queue()`:

```python
def queue_for_forge(lead_id: str, sio_lead_id: int):
    """Write a trigger file for The Forge to pick up and process."""
    os.makedirs(FORGE_TRIGGER_DIR, exist_ok=True)
    trigger_file = os.path.join(FORGE_TRIGGER_DIR, f"{sio_lead_id}.json")
    with open(trigger_file, "w") as f:
        json.dump({
            "sio_lead_id": sio_lead_id,
            "meta_lead_id": lead_id,
            "queued_at": datetime.now(timezone.utc).isoformat(),
        }, f, indent=2)
    log.info(f"  Queued lead {sio_lead_id} for Forge processing")
```

**Step 2: Call queue_for_forge after successful push**

In `poll_once()`, update the success path (around line 266):

Change:
```python
        result = push_lead_to_dashboard(lead_data, session)
        if result in ("success", "duplicate"):
            known_ids.add(lead_id)
            if result == "success":
                imported += 1
```

To:
```python
        result, resp_data = push_lead_to_dashboard(lead_data, session)
        if result in ("success", "duplicate"):
            known_ids.add(lead_id)
            if result == "success":
                imported += 1
                sio_lead_id = resp_data.get("lead_id")
                if sio_lead_id:
                    queue_for_forge(lead_id, sio_lead_id)
```

**Step 3: Update push_lead_to_dashboard to return response data**

Change the return values to include response data:

```python
def push_lead_to_dashboard(lead_data: dict, session: str) -> tuple[str, dict]:
    """Push a lead to the SIO dashboard. Returns (status, response_data)."""
    try:
        resp = requests.post(
            f"{DASHBOARD_URL}/api/leads",
            json=lead_data,
            cookies={"voltage_sio_session": session},
            timeout=15,
        )
        if resp.status_code == 200:
            result = resp.json()
            log.info(f"  Imported: {lead_data.get('first_name', '?')} {lead_data.get('last_name', '?')} -> ID {result.get('lead_id')}")
            return "success", result
        elif resp.status_code == 400:
            detail = resp.json().get("detail", resp.text)
            log.warning(f"  Skipped: {lead_data.get('email', '?')} -- {detail}")
            return "duplicate", {}
        else:
            log.warning(f"  Dashboard error ({resp.status_code}): {lead_data.get('email', '?')}")
            return "error", {}
    except Exception as e:
        log.error(f"  Failed to push lead: {e}")
        return "error", {}
```

**Step 4: Commit**

```bash
cd C:\path\to\sio-project
git add lead_poller.py
git commit -m "feat: queue new leads for Forge processing via trigger files"
```

---

## Phase 2: Forge-Side Lead Processor

### Task 4: Create the Forge lead watcher script

**Files:**
- Create: `C:\path\to\the-forge\scripts\lead_watcher.py`

**Step 1: Write the watcher**

This script watches the `.forge_queue/` directory in the SIO repo for trigger files. When it finds one, it invokes `/process-lead` via subprocess (calling `claude` CLI). This runs as a companion to the poller.

```python
"""
Forge Lead Watcher
Watches for trigger files from the lead poller and invokes /process-lead.
Runs alongside lead_poller.py as a Windows Scheduled Task.

Usage:
    python lead_watcher.py              # Process queue once
    python lead_watcher.py --daemon     # Watch continuously (every 60s)
"""

import json
import logging
import os
import subprocess
import sys
import time
from pathlib import Path

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [WATCHER] %(levelname)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("lead_watcher")

# Paths
SIO_DIR = Path(r"C:\path\to\sio-project")
FORGE_DIR = Path(r"C:\path\to\the-forge")
QUEUE_DIR = SIO_DIR / ".forge_queue"
PROCESSED_DIR = SIO_DIR / ".forge_processed"


def get_pending_triggers() -> list[Path]:
    """Get all unprocessed trigger files."""
    if not QUEUE_DIR.exists():
        return []
    return sorted(QUEUE_DIR.glob("*.json"))


def process_lead(trigger_file: Path) -> bool:
    """Invoke /process-lead for a single lead via claude CLI."""
    try:
        with open(trigger_file) as f:
            trigger = json.load(f)

        sio_lead_id = trigger["sio_lead_id"]
        log.info(f"Processing lead {sio_lead_id}...")

        # Invoke claude with /process-lead
        result = subprocess.run(
            [
                "claude",
                "-p",
                f"/process-lead {sio_lead_id}",
                "--cwd",
                str(FORGE_DIR),
            ],
            capture_output=True,
            text=True,
            timeout=300,  # 5 min max per lead
            cwd=str(FORGE_DIR),
        )

        if result.returncode == 0:
            log.info(f"Lead {sio_lead_id} processed successfully")
            # Move trigger to processed
            PROCESSED_DIR.mkdir(exist_ok=True)
            trigger_file.rename(PROCESSED_DIR / trigger_file.name)
            return True
        else:
            log.error(f"Lead {sio_lead_id} processing failed: {result.stderr[:500]}")
            return False

    except subprocess.TimeoutExpired:
        log.error(f"Lead processing timed out for {trigger_file.name}")
        return False
    except Exception as e:
        log.error(f"Failed to process {trigger_file.name}: {e}")
        return False


def process_queue_once():
    """Process all pending trigger files."""
    triggers = get_pending_triggers()
    if not triggers:
        log.info("No pending leads in queue.")
        return 0

    log.info(f"Found {len(triggers)} pending lead(s)")
    processed = 0
    for trigger_file in triggers:
        if process_lead(trigger_file):
            processed += 1
    log.info(f"Processed {processed}/{len(triggers)} leads")
    return processed


def main():
    import argparse

    parser = argparse.ArgumentParser(description="Forge Lead Watcher")
    parser.add_argument("--daemon", action="store_true", help="Watch continuously (every 60s)")
    args = parser.parse_args()

    if args.daemon:
        log.info("Starting lead watcher daemon (interval: 60s)")
        while True:
            try:
                process_queue_once()
            except Exception as e:
                log.error(f"Watcher cycle failed: {e}")
            time.sleep(60)
    else:
        process_queue_once()


if __name__ == "__main__":
    main()
```

**Step 2: Commit**

```bash
cd "C:\path\to\the-forge"
git add scripts/lead_watcher.py
git commit -m "feat: add lead watcher script to invoke /process-lead from poller triggers"
```

---

### Task 5: Create the combined launcher script

**Files:**
- Create: `C:\path\to\the-forge\scripts\start_lead_pipeline.bat`

**Step 1: Write a batch file that starts both the poller and watcher**

```bat
@echo off
REM Start the SIO lead pipeline: poller + Forge watcher
REM Run this on login via Windows Task Scheduler

echo Starting Voltage SIO Lead Pipeline...
echo.

REM Start the lead poller (polls Meta every 10 min, pushes to SIO)
start "SIO Lead Poller" /min cmd /c "cd /d C:\path\to\sio-project && python lead_poller.py --daemon"

REM Wait a moment for poller to initialize
timeout /t 5 /nobreak > nul

REM Start the Forge lead watcher (picks up new leads, runs /process-lead)
start "Forge Lead Watcher" /min cmd /c "cd /d C:\path\to\the-forge && python scripts\lead_watcher.py --daemon"

echo Lead pipeline started. Both windows are minimized.
echo Close both "SIO Lead Poller" and "Forge Lead Watcher" windows to stop.
```

**Step 2: Commit**

```bash
cd "C:\path\to\the-forge"
git add scripts/start_lead_pipeline.bat
git commit -m "feat: add launcher script for lead poller + Forge watcher"
```

---

### Task 6: Create Windows Scheduled Task

**Files:**
- None (system configuration)

**Step 1: Create the scheduled task via PowerShell**

```powershell
$action = New-ScheduledTaskAction -Execute "C:\path\to\the-forge\scripts\start_lead_pipeline.bat"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "your-username"
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskName "Voltage SIO Lead Pipeline" -Action $action -Trigger $trigger -Settings $settings -Description "Polls Meta for leads, pushes to SIO, triggers Forge intelligence processing"
```

**Step 2: Verify the task exists**

```powershell
Get-ScheduledTask -TaskName "Voltage SIO Lead Pipeline"
```

Expected: Task shows as "Ready" status.

---

## Phase 3: End-to-End Test

### Task 7: Test the full pipeline

**Step 1: Run the poller once manually**

```bash
cd C:\path\to\sio-project
python lead_poller.py
```

Check output for:
- "Found X active/paused ad(s)"
- "Total unique leads found: X"
- "New leads to import: X"
- "Queued lead X for Forge processing" (if new leads found)

**Step 2: Check trigger files were created**

```bash
ls C:\path\to\sio-project\.forge_queue\
```

Should contain JSON files for each new lead.

**Step 3: Run the watcher once manually**

```bash
cd "C:\path\to\the-forge"
python scripts/lead_watcher.py
```

Check output for:
- "Found X pending lead(s)"
- "Processing lead X..."
- "Lead X processed successfully"

**Step 4: Verify in SIO dashboard**

Go to https://your-sio-instance.example.com and check:
- New leads appear with correct name/email/company
- Leads have qualification (Hot/Warm/Cold)
- Research reports visible on lead detail
- Email drafts visible in approval queue

**Step 5: Test the launcher**

Double-click `start_lead_pipeline.bat`. Verify two minimized windows appear. Wait 10+ minutes. Check SIO for any new leads that came in during that time.

**Step 6: Test the scheduled task**

```powershell
Start-ScheduledTask -TaskName "Voltage SIO Lead Pipeline"
```

Verify both processes start.

---

## Summary of All Files

### SIO Repo
| File | Action | Task |
|------|--------|------|
| .env.local | Create | Task 1 |
| lead_poller.py | Modify | Task 3 |

### Forge Repo
| File | Action | Task |
|------|--------|------|
| scripts/lead_watcher.py | Create | Task 4 |
| scripts/start_lead_pipeline.bat | Create | Task 5 |
| docs/plans/2026-03-20-sio-pipeline-activation-impl.md | Create | This file |

### System
| Action | Task |
|--------|------|
| Windows Scheduled Task | Task 6 |

### Commits (3 total)
1. `feat: queue new leads for Forge processing via trigger files`
2. `feat: add lead watcher script to invoke /process-lead from poller triggers`
3. `feat: add launcher script for lead poller + Forge watcher`
