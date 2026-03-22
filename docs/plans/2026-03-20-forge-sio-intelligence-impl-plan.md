# Forge-Powered SIO Lead Intelligence -- Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace SIO's internal LLM intelligence with The Forge as the sole intelligence engine. SIO becomes a pure CRM/dashboard with no API keys needed.

**Architecture:** The Forge runs a lead poller that discovers new Meta leads, pushes them to SIO's database, then processes each lead through a /process-lead skill (qualify, research, draft). Results are pushed back to SIO via new API endpoints. Dashboard buttons queue requests for The Forge instead of launching local LLM jobs.

**Tech Stack:** Python/FastAPI (SIO backend), React/TypeScript (SIO frontend), Claude Code skills (Forge), Meta Graph API v19.0, SQLite

**Design Doc:** `docs/plans/2026-03-20-forge-sio-intelligence-design.md`

**Codex Review Findings (incorporated below):**
- P1: /process-lead needs a callable Python worker, not just a SKILL.md
- P1: Processing queue needs atomic claim/lease to prevent duplicate processing
- P1: Poller must not burn lead IDs on transient dashboard failures
- P1: Polled leads bypass auto-pipeline (by design -- Forge replaces it)
- P2: Poll recently-paused ads too, not just ACTIVE
- P2: Paginate ads listing beyond 100
- P2: Ghostwrite-only requests need a separate path from full processing

---

## Phase 1: SIO Backend (API Endpoints + Database)

### Task 1: Add processing_queue table and qualification columns

**Files:**
- Modify: `C:\path\to\sio-project\database.py`

**Step 1: Add processing_queue table to init_db()**

Add after the existing `email_variants` table creation:

```python
# ── Processing Queue (Forge integration) ─────────────────
cursor.execute("""
    CREATE TABLE IF NOT EXISTS processing_queue (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_id         INTEGER NOT NULL,
        request_type    TEXT NOT NULL DEFAULT 'full',
        status          TEXT NOT NULL DEFAULT 'queued',
        requested_at    TEXT NOT NULL,
        claimed_at      TEXT,
        completed_at    TEXT,
        result_summary  TEXT,
        FOREIGN KEY (lead_id) REFERENCES leads(id)
    )
""")
```

**Step 2: Add qualification columns to leads table**

Add after table creation (safe ALTER TABLE with try/except for existing DBs):

```python
for col, col_type in [("qualification", "TEXT"), ("qualification_reason", "TEXT")]:
    try:
        cursor.execute(f"ALTER TABLE leads ADD COLUMN {col} {col_type}")
    except Exception:
        pass  # Column already exists
```

**Step 3: Add CRUD functions for processing_queue**

```python
def add_to_processing_queue(lead_id, request_type="full"):
    conn = get_connection()
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    cursor = conn.execute(
        "INSERT INTO processing_queue (lead_id, request_type, status, requested_at) VALUES (?, ?, 'queued', ?)",
        (lead_id, request_type, now)
    )
    queue_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return queue_id

def claim_queue_item(queue_id):
    """Atomically claim a queued item. Returns True if claimed, False if already taken."""
    conn = get_connection()
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    cursor = conn.execute(
        "UPDATE processing_queue SET status = 'processing', claimed_at = ? WHERE id = ? AND status = 'queued'",
        (now, queue_id)
    )
    claimed = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return claimed

def complete_queue_item(queue_id, result_summary=""):
    conn = get_connection()
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn.execute(
        "UPDATE processing_queue SET status = 'done', completed_at = ?, result_summary = ? WHERE id = ?",
        (now, result_summary, queue_id)
    )
    conn.commit()
    conn.close()

def get_pending_queue_items():
    conn = get_connection()
    rows = conn.execute(
        "SELECT pq.*, l.first_name, l.last_name, l.company_name FROM processing_queue pq JOIN leads l ON pq.lead_id = l.id WHERE pq.status = 'queued' ORDER BY pq.requested_at ASC"
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

def update_lead_qualification(lead_id, qualification, reason):
    conn = get_connection()
    conn.execute(
        "UPDATE leads SET qualification = ?, qualification_reason = ? WHERE id = ?",
        (qualification, reason, lead_id)
    )
    conn.commit()
    conn.close()
```

**Step 4: Add insert functions for external Scouter/Ghostwriter results**

```python
def insert_external_scouter_report(lead_id, homepage_text, competitors, marketing_gaps, raw_output):
    """Insert a Scouter report from an external source (The Forge)."""
    conn = get_connection()
    conn.execute("""
        INSERT INTO scouter_reports (lead_id, homepage_text, competitors, marketing_gaps, raw_llm_output)
        VALUES (?, ?, ?, ?, ?)
    """, (lead_id, homepage_text, competitors, marketing_gaps, raw_output))
    conn.commit()
    conn.close()

def insert_external_draft(lead_id, subject_line, body, service_tier="B"):
    """Insert a Ghostwriter draft from an external source (The Forge)."""
    conn = get_connection()
    conn.execute("""
        INSERT INTO drafted_emails (lead_id, subject_line, body, service_tier, version)
        VALUES (?, ?, ?, ?, 1)
    """, (lead_id, subject_line, body, service_tier))
    conn.commit()
    conn.close()
```

**Step 5: Commit**
```bash
git add database.py
git commit -m "feat: add processing_queue table, qualification columns, and external insert functions"
```

---

### Task 2: Add new API endpoints to dashboard_server.py

**Files:**
- Modify: `C:\path\to\sio-project\dashboard_server.py`

**Step 1: Add Pydantic models for new endpoints**

Add after existing model definitions (~line 108):

```python
class ExternalReport(BaseModel):
    homepage_text: str = ""
    competitors: list[str] = []
    marketing_gaps: str = ""
    raw_llm_output: str = ""
    qualification: str = ""
    qualification_reason: str = ""

class ExternalDraft(BaseModel):
    subject_line: str
    body: str
    service_tier: str = "B"

class QueueRequest(BaseModel):
    request_type: Literal["scout", "ghostwrite", "full"] = "full"
```

**Step 2: Add the report endpoint**

```python
@app.post("/api/leads/{lead_id}/report")
def accept_external_report(lead_id: int, payload: ExternalReport) -> dict[str, Any]:
    if not db.get_lead_by_id(lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")
    competitors_str = ", ".join(payload.competitors) if payload.competitors else ""
    db.insert_external_scouter_report(
        lead_id, payload.homepage_text, competitors_str,
        payload.marketing_gaps, payload.raw_llm_output
    )
    if payload.qualification:
        db.update_lead_qualification(lead_id, payload.qualification, payload.qualification_reason)
    db.update_lead_status(lead_id, "Researched", performed_by="Forge Scouter")
    return {"lead": _detail_lead_payload(lead_id)}
```

**Step 3: Add the draft endpoint**

```python
@app.post("/api/leads/{lead_id}/draft")
def accept_external_draft(lead_id: int, payload: ExternalDraft) -> dict[str, Any]:
    if not db.get_lead_by_id(lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")
    db.insert_external_draft(lead_id, payload.subject_line, payload.body, payload.service_tier)
    db.update_lead_status(lead_id, "Drafted", performed_by="Forge Ghostwriter")
    return {"lead": _detail_lead_payload(lead_id)}
```

**Step 4: Add the learning-snapshot endpoint**

```python
@app.get("/api/learning-snapshot")
def get_learning_snapshot() -> dict[str, Any]:
    return build_learning_snapshot()
```

**Step 5: Add processing queue endpoints**

```python
@app.get("/api/processing-queue")
def get_processing_queue() -> dict[str, Any]:
    items = db.get_pending_queue_items()
    return {"queue": items}

@app.post("/api/processing-queue/{lead_id}")
def add_to_queue(lead_id: int, payload: QueueRequest) -> dict[str, Any]:
    if not db.get_lead_by_id(lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")
    queue_id = db.add_to_processing_queue(lead_id, payload.request_type)
    return {"queue_id": queue_id, "status": "queued"}

@app.post("/api/processing-queue/{queue_id}/claim")
def claim_queue_item(queue_id: int) -> dict[str, Any]:
    claimed = db.claim_queue_item(queue_id)
    if not claimed:
        raise HTTPException(status_code=409, detail="Item already claimed or not found")
    return {"claimed": True}

@app.patch("/api/processing-queue/{queue_id}")
def complete_queue_item(queue_id: int, result_summary: str = "") -> dict[str, Any]:
    db.complete_queue_item(queue_id, result_summary)
    return {"completed": True}
```

**Step 6: Rewire the existing scout/ghostwrite buttons to use processing queue**

Replace the existing `run_lead_scouter` and `run_lead_ghostwriter` functions:

```python
@app.post("/api/leads/{lead_id}/scout", status_code=202)
def run_lead_scouter(lead_id: int, payload: ScoutRequest) -> dict[str, Any]:
    if not db.get_lead_by_id(lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")
    queue_id = db.add_to_processing_queue(lead_id, "scout")
    return {"queued": True, "queue_id": queue_id, "message": "Queued for Forge processing"}

@app.post("/api/leads/{lead_id}/ghostwrite", status_code=202)
def run_lead_ghostwriter(lead_id: int) -> dict[str, Any]:
    if not db.get_lead_by_id(lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")
    queue_id = db.add_to_processing_queue(lead_id, "ghostwrite")
    return {"queued": True, "queue_id": queue_id, "message": "Queued for Forge processing"}
```

**Step 7: Commit**
```bash
git add dashboard_server.py
git commit -m "feat: add Forge integration endpoints, processing queue, and rewire scout/ghostwrite buttons"
```

---

### Task 3: Update SIO frontend to show queue status

**Files:**
- Modify: `C:\path\to\sio-project\frontend\src\App.tsx`

**Step 1: Update the Scouter/Ghostwriter button click handlers**

Find the existing `handleScout` and `handleGhostwrite` functions. Update them to show "Queued for Forge" status instead of launching a job poller:

- When the API returns `{"queued": true}`, show a toast/status: "Queued for Forge processing. Results will appear within 10 minutes."
- Change the button text from "Run Scouter" to "Queue Research" and "Run Ghostwriter" to "Queue Draft"
- If a lead has a pending queue item, show a badge: "Processing in Forge..." with the timestamp

**Step 2: Add queue status indicator to lead detail view**

When viewing a lead, if there's a pending queue item for that lead, show a status bar:
- "Research queued at [time] -- Forge will process this within 10 minutes"
- "Draft queued at [time] -- Forge will process this within 10 minutes"

**Step 3: Commit**
```bash
cd frontend && npm run build && cd ..
git add frontend/
git commit -m "feat: update dashboard buttons to queue for Forge processing"
```

---

## Phase 2: Forge Side (Skill + SIO Client + Poller Fixes)

### Task 4: Create the SIO API client for The Forge

**Files:**
- Create: `C:\path\to\the-forge\scripts\sio_client.py`

**Step 1: Write the SIO client**

A Python module that authenticates with SIO and provides methods for all the API calls The Forge needs:

```python
"""
SIO API Client for The Forge.
Authenticates with the SIO dashboard and provides methods to:
- Fetch leads and lead details
- Push Scouter reports and Ghostwriter drafts
- Check and claim processing queue items
- Fetch learning snapshots
"""
import requests
import logging

log = logging.getLogger("sio_client")

class SIOClient:
    def __init__(self, base_url="https://your-sio-instance.example.com", password="YOUR_PASSWORD"):
        self.base_url = base_url.rstrip("/")
        self.password = password
        self.session = requests.Session()
        self._authenticated = False

    def authenticate(self) -> bool:
        resp = self.session.post(f"{self.base_url}/api/auth/login", json={"password": self.password})
        self._authenticated = resp.status_code == 200
        return self._authenticated

    def _ensure_auth(self):
        if not self._authenticated:
            self.authenticate()

    def get_lead(self, lead_id: int) -> dict:
        self._ensure_auth()
        resp = self.session.get(f"{self.base_url}/api/leads/{lead_id}")
        resp.raise_for_status()
        return resp.json().get("lead", resp.json())

    def get_new_leads(self) -> list:
        self._ensure_auth()
        resp = self.session.get(f"{self.base_url}/api/leads")
        resp.raise_for_status()
        return [l for l in resp.json().get("leads", []) if l["status"] == "New"]

    def push_report(self, lead_id: int, report: dict) -> dict:
        self._ensure_auth()
        resp = self.session.post(f"{self.base_url}/api/leads/{lead_id}/report", json=report)
        resp.raise_for_status()
        return resp.json()

    def push_draft(self, lead_id: int, draft: dict) -> dict:
        self._ensure_auth()
        resp = self.session.post(f"{self.base_url}/api/leads/{lead_id}/draft", json=draft)
        resp.raise_for_status()
        return resp.json()

    def get_learning_snapshot(self) -> dict:
        self._ensure_auth()
        resp = self.session.get(f"{self.base_url}/api/learning-snapshot")
        resp.raise_for_status()
        return resp.json()

    def get_processing_queue(self) -> list:
        self._ensure_auth()
        resp = self.session.get(f"{self.base_url}/api/processing-queue")
        resp.raise_for_status()
        return resp.json().get("queue", [])

    def claim_queue_item(self, queue_id: int) -> bool:
        self._ensure_auth()
        resp = self.session.post(f"{self.base_url}/api/processing-queue/{queue_id}/claim")
        return resp.status_code == 200

    def complete_queue_item(self, queue_id: int, summary: str = "") -> bool:
        self._ensure_auth()
        resp = self.session.patch(
            f"{self.base_url}/api/processing-queue/{queue_id}",
            params={"result_summary": summary}
        )
        return resp.status_code == 200

    def create_lead(self, lead_data: dict) -> dict:
        self._ensure_auth()
        resp = self.session.post(f"{self.base_url}/api/leads", json=lead_data)
        resp.raise_for_status()
        return resp.json()

    def update_lead_status(self, lead_id: int, status: str) -> dict:
        self._ensure_auth()
        resp = self.session.patch(
            f"{self.base_url}/api/leads/{lead_id}/status",
            json={"status": status}
        )
        resp.raise_for_status()
        return resp.json()
```

**Step 2: Commit**
```bash
git add scripts/sio_client.py
git commit -m "feat: add SIO API client for Forge-side lead processing"
```

---

### Task 5: Create the /process-lead Forge skill

**Files:**
- Create: `C:\path\to\the-forge\.claude\skills\process-lead\SKILL.md`

**Step 1: Write the SKILL.md**

This is the Forge skill definition that orchestrates lead qualification, research, and drafting. It uses the SIO client (scripts/sio_client.py) and web search to process leads.

The skill should cover:
- Fetching lead from SIO
- Qualification logic (Hot/Warm/Cold/Disqualify)
- Scouter phase: web search, website analysis, competitor identification, Krisp check, vault cross-reference
- Ghostwriter phase: brand voice, learning snapshot, personalized draft
- Pushing results back to SIO
- Logging to vault
- Handling request_type variations (full, scout-only, ghostwrite-only per Codex P2 finding)

**Step 2: Commit**
```bash
git add .claude/skills/process-lead/SKILL.md
git commit -m "feat: add /process-lead skill for Forge-powered lead intelligence"
```

---

### Task 6: Fix lead_poller.py (Codex findings + Forge integration)

**Files:**
- Modify: `C:\path\to\sio-project\lead_poller.py`

**Step 1: Fix P1 -- Don't burn lead IDs on transient failures**

Change `push_lead_to_dashboard()` failure handling. Only add to `known_ids` on success or permanent failure (duplicate email). On transient errors (5xx, timeout, connection refused), leave the ID out so it retries next cycle:

```python
def push_lead_to_dashboard(lead_data: dict, session: str) -> str:
    """Returns 'success', 'duplicate', or 'error'."""
    try:
        resp = requests.post(...)
        if resp.status_code == 200:
            return "success"
        elif resp.status_code == 400 and "duplicate" in resp.text.lower():
            return "duplicate"
        else:
            return "error"
    except Exception:
        return "error"
```

In `poll_once()`, only add to `known_ids` if result is "success" or "duplicate":

```python
result = push_lead_to_dashboard(lead_data, session)
if result in ("success", "duplicate"):
    known_ids.add(lead_id)
    if result == "success":
        imported += 1
# If "error", don't add to known_ids -- retry next cycle
```

**Step 2: Fix P2 -- Include recently paused ads**

Change `get_active_ad_ids()` to query for ACTIVE and PAUSED ads:

```python
"effective_status": '["ACTIVE","PAUSED"]',
```

**Step 3: Fix P2 -- Paginate ads listing**

Add pagination to `get_active_ad_ids()` similar to `get_leads_for_ad()`:

```python
all_ads = []
while url:
    resp = requests.get(url, params=params, timeout=30)
    resp.raise_for_status()
    data = resp.json()
    all_ads.extend(data.get("data", []))
    url = data.get("paging", {}).get("next")
    params = {}
return [ad["id"] for ad in all_ads]
```

**Step 4: Add processing queue checking**

After the normal lead poll, check SIO's processing queue and log any pending items:

```python
def check_processing_queue():
    """Check SIO for manual processing requests from dashboard buttons."""
    try:
        session = get_dashboard_session()
        if not session:
            return []
        resp = requests.get(
            f"{DASHBOARD_URL}/api/processing-queue",
            cookies={"voltage_sio_session": session},
            timeout=10,
        )
        if resp.status_code == 200:
            items = resp.json().get("queue", [])
            if items:
                log.info(f"Found {len(items)} pending queue item(s) for Forge processing")
            return items
    except Exception as e:
        log.error(f"Failed to check processing queue: {e}")
    return []
```

**Step 5: Commit**
```bash
git add lead_poller.py
git commit -m "fix: address Codex findings -- retry transient failures, paginate ads, include paused ads"
```

---

## Phase 3: Integration + Push

### Task 7: Push SIO changes and notify Chris

**Step 1: Push all SIO commits**
```bash
cd C:\path\to\sio-project
git push origin main
```

**Step 2: Create a deployment note for Chris**

Write a summary of what changed and what Chris needs to do:
- Pull latest from main
- Restart the server (database migrations happen automatically via init_db)
- No new API keys needed
- The .env.production file is available as a reference
- LLM keys are now optional (Forge handles intelligence)

### Task 8: Test end-to-end

**Step 1: Verify SIO endpoints work**

```bash
# Authenticate
curl -c cookies.txt https://your-sio-instance.example.com/api/auth/login -H "Content-Type: application/json" -d '{"password":"YOUR_PASSWORD"}'

# Push a test report
curl -b cookies.txt https://your-sio-instance.example.com/api/leads/3/report -H "Content-Type: application/json" -d '{"homepage_text":"Test","competitors":["A","B"],"marketing_gaps":"Test gaps","raw_llm_output":"Test","qualification":"warm","qualification_reason":"Test qualification"}'

# Push a test draft
curl -b cookies.txt https://your-sio-instance.example.com/api/leads/3/draft -H "Content-Type: application/json" -d '{"subject_line":"Test Subject","body":"Test body","service_tier":"B"}'

# Check learning snapshot
curl -b cookies.txt https://your-sio-instance.example.com/api/learning-snapshot

# Check processing queue
curl -b cookies.txt https://your-sio-instance.example.com/api/processing-queue
```

**Step 2: Run /process-lead on a real lead**

```
/process-lead 3
```

Verify:
- Lead 3 (Melvin Lesure, AID Of Indiana) gets researched
- Report appears in SIO dashboard
- Draft appears in Mark's approval queue
- Vault log created at vault/_forge/learnings/

**Step 3: Test dashboard button rewire**

In the SIO dashboard, click "Queue Research" on a lead. Verify:
- Queue item appears in /api/processing-queue
- Next poller cycle picks it up
- Results are pushed back

---

## Summary of All Files

### SIO Repo (github.com/BeastBossNasty/Voltage-SIO)
| File | Action | Task |
|------|--------|------|
| database.py | Modify | Task 1 |
| dashboard_server.py | Modify | Task 2 |
| frontend/src/App.tsx | Modify | Task 3 |
| lead_poller.py | Modify | Task 6 |

### Forge Repo (this repo)
| File | Action | Task |
|------|--------|------|
| scripts/sio_client.py | Create | Task 4 |
| .claude/skills/process-lead/SKILL.md | Create | Task 5 |
| docs/plans/2026-03-20-forge-sio-intelligence-impl-plan.md | Create | This file |

### Commits (8 total)
1. `feat: add processing_queue table, qualification columns, and external insert functions`
2. `feat: add Forge integration endpoints, processing queue, and rewire scout/ghostwrite buttons`
3. `feat: update dashboard buttons to queue for Forge processing`
4. `feat: add SIO API client for Forge-side lead processing`
5. `feat: add /process-lead skill for Forge-powered lead intelligence`
6. `fix: address Codex findings -- retry transient failures, paginate ads, include paused ads`
7. `chore: push SIO changes for Chris to deploy`
8. `test: verify end-to-end Forge-SIO lead processing`
