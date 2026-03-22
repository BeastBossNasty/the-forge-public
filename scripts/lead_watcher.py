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
import shutil
import subprocess
import time
from pathlib import Path

import requests

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [WATCHER] %(levelname)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("lead_watcher")

# Paths
SIO_DIR = Path(os.environ.get("SIO_DIR", str(Path(__file__).parent.parent.parent / "Voltage-SIO-git")))
FORGE_DIR = Path(os.environ.get("FORGE_DIR", str(Path(__file__).parent.parent)))
QUEUE_DIR = SIO_DIR / ".forge_queue"
PROCESSED_DIR = SIO_DIR / ".forge_processed"

# SIO dashboard config
SIO_URL = os.environ.get("SIO_URL", "https://your-sio-instance.example.com")
SIO_PASSWORD = os.environ.get("SIO_PASSWORD", "YOUR_PASSWORD")


def get_pending_triggers() -> list[Path]:
    """Get all unprocessed trigger files."""
    if not QUEUE_DIR.exists():
        return []
    return sorted(QUEUE_DIR.glob("*.json"))


def process_lead(trigger_file: Path) -> bool:
    """Process a lead from a trigger file, then move to processed."""
    try:
        with open(trigger_file) as f:
            trigger = json.load(f)

        sio_lead_id = trigger["sio_lead_id"]
        success = invoke_process_lead(sio_lead_id)

        if success:
            PROCESSED_DIR.mkdir(exist_ok=True)
            trigger_file.rename(PROCESSED_DIR / trigger_file.name)

        return success

    except Exception as e:
        log.error(f"Failed to process {trigger_file.name}: {e}")
        return False


def invoke_process_lead(sio_lead_id: int, mode: str = "full") -> bool:
    """Invoke /process-lead via claude CLI. mode is 'full', 'scout', or 'ghostwrite'."""
    try:
        claude_bin = shutil.which("claude")
        if not claude_bin:
            claude_bin = os.path.expanduser("~/AppData/Roaming/npm/claude.cmd")
            if not os.path.exists(claude_bin):
                log.error("claude CLI not found in PATH or npm globals")
                return False

        if mode == "full":
            cmd = f"/process-lead {sio_lead_id}"
        else:
            cmd = f"/process-lead {sio_lead_id} (request_type: {mode})"
        log.info(f"Invoking: {cmd}")

        result = subprocess.run(
            [claude_bin, "-p", cmd],
            capture_output=True,
            text=True,
            timeout=300,
            cwd=str(FORGE_DIR),
            shell=True,
        )

        if result.returncode == 0:
            log.info(f"Lead {sio_lead_id} processed successfully")
            return True
        else:
            log.error(f"Lead {sio_lead_id} processing failed: {result.stderr[:500]}")
            return False

    except subprocess.TimeoutExpired:
        log.error(f"Lead {sio_lead_id} processing timed out")
        return False
    except Exception as e:
        log.error(f"Failed to process lead {sio_lead_id}: {e}")
        return False


def check_sio_processing_queue() -> int:
    """Check SIO's processing queue for manual requests (dashboard button clicks)."""
    try:
        session = requests.Session()
        resp = session.post(f"{SIO_URL}/api/auth/login", json={"password": SIO_PASSWORD}, timeout=10)
        if resp.status_code != 200:
            log.warning("Could not authenticate with SIO for queue check")
            return 0

        resp = session.get(f"{SIO_URL}/api/processing-queue", timeout=10)
        if resp.status_code != 200:
            return 0

        items = resp.json().get("queue", [])
        if not items:
            return 0

        log.info(f"Found {len(items)} SIO processing queue item(s)")
        processed = 0
        for item in items:
            queue_id = item["id"]
            lead_id = item["lead_id"]
            request_type = item.get("request_type", "full")

            # Claim the item atomically
            claim_resp = session.post(f"{SIO_URL}/api/processing-queue/{queue_id}/claim", timeout=10)
            if claim_resp.status_code != 200:
                log.warning(f"Queue item {queue_id} already claimed, skipping")
                continue

            if invoke_process_lead(lead_id, request_type):
                session.patch(
                    f"{SIO_URL}/api/processing-queue/{queue_id}",
                    params={"result_summary": f"Processed by Forge ({request_type})"},
                    timeout=10,
                )
                processed += 1
            else:
                # Mark as failed so it doesn't block the queue
                session.patch(
                    f"{SIO_URL}/api/processing-queue/{queue_id}",
                    params={"result_summary": "Forge processing failed"},
                    timeout=10,
                )

        return processed

    except Exception as e:
        log.error(f"Failed to check SIO processing queue: {e}")
        return 0


def process_queue_once():
    """Process trigger files from poller + SIO processing queue."""
    total = 0

    # 1. Process trigger files from lead poller (new lead imports)
    triggers = get_pending_triggers()
    if triggers:
        log.info(f"Found {len(triggers)} trigger file(s)")
        for trigger_file in triggers:
            if process_lead(trigger_file):
                total += 1

    # 2. Check SIO processing queue (dashboard button clicks)
    total += check_sio_processing_queue()

    if total == 0:
        log.info("No pending work.")
    else:
        log.info(f"Processed {total} item(s) total")
    return total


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
