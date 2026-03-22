"""
SIO API Client for The Forge.
Authenticates with the SIO dashboard and provides methods to:
- Fetch leads and lead details
- Push Scouter reports and Ghostwriter drafts
- Check and claim processing queue items
- Fetch learning snapshots
"""
import os
import requests
import logging

log = logging.getLogger("sio_client")

class SIOClient:
    def __init__(self, base_url=None, password=None):
        base_url = base_url or os.environ.get("SIO_BASE_URL", "https://your-sio-instance.example.com")
        password = password or os.environ.get("SIO_PASSWORD", "")
        self.base_url = base_url.rstrip("/")
        self.password = password
        self.session = requests.Session()
        self._authenticated = False

    def authenticate(self) -> bool:
        resp = self.session.post(f"{self.base_url}/api/auth/login", json={"password": self.password})
        self._authenticated = resp.status_code == 200
        if self._authenticated:
            log.info("Authenticated with SIO dashboard")
        else:
            log.error(f"SIO authentication failed: {resp.status_code}")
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
