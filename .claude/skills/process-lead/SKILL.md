# Process Lead

## Purpose
Process a lead through The Forge's intelligence pipeline: qualify, research (Scouter), and draft outreach (Ghostwriter). Replaces SIO's internal LLM processing with Forge-powered intelligence.

## Trigger
- Automatic: Lead poller finds new leads and triggers this skill
- Manual: `/process-lead [lead-id]` or `/process-lead all-new`
- Dashboard: Mark clicks "Queue Research" or "Queue Draft" button, Forge picks up from processing queue

## Arguments
- `[lead-id]` -- Process a specific lead by SIO lead ID
- `all-new` -- Process all leads with status "New"
- `queue` -- Check the processing queue and process pending items

## Steps

### 1. Connect to SIO
- Import `scripts.sio_client` and create an SIOClient instance
- Authenticate with the SIO dashboard
- If processing a specific lead: fetch it via `client.get_lead(lead_id)`
- If processing all-new: fetch via `client.get_new_leads()`
- If processing queue: fetch via `client.get_processing_queue()`, claim items via `client.claim_queue_item(queue_id)`

### 2. Lead Qualification (Quick Pass/Fail)
For each lead, classify based on available data:

| Classification | Criteria | Action |
|---|---|---|
| **Hot** | Real company with website, clear B2B fit, decision-maker title (VP, Director, CMO, Owner) | Full processing |
| **Warm** | Real company but vague title or unclear fit | Full processing |
| **Cold** | Individual/freelancer, very small business, unclear intent | Research only, flag for review |
| **Disqualify** | Spam, test submissions, retired, competitors, fake data | Update SIO status, log reason, stop |

Push qualification to SIO via the report endpoint's qualification fields.

### 3. Scouter Phase (Research)
Skip if request_type is "ghostwrite" (ghostwrite-only path per Codex P2 finding).

Research the lead using all available tools:

1. **Web search** the company name and person name
2. **Analyze their website** (full site, not truncated) -- look for:
   - What they sell / their industry
   - Current marketing approach (are they running ads? SEO? Social?)
   - Technology stack signals
   - Company size indicators
3. **Check Meta Ad Library** for existing ad activity
4. **Identify competitors** and marketing gaps
5. **Check Krisp meetings** (via Krisp MCP) for any prior mentions of this company or contact
6. **Cross-reference vault** for existing client relationships or past interactions
7. **Pull Voltage context** from vault -- what services does Voltage offer that match their gaps?

Compile findings into a structured report and push to SIO:
```python
client.push_report(lead_id, {
    "homepage_text": "Key findings from website analysis...",
    "competitors": ["Competitor1", "Competitor2", "Competitor3"],
    "marketing_gaps": "Full markdown analysis of gaps and opportunities...",
    "raw_llm_output": "Complete research output...",
    "qualification": "hot",  # or warm/cold/disqualify
    "qualification_reason": "B2B company running Meta ads, VP Marketing title"
})
```

### 4. Ghostwriter Phase (Draft Outreach)
Skip if request_type is "scout" (scout-only path per Codex P2 finding).

1. Read the Scouter report (either just created or previously existing)
2. Pull Voltage brand voice from vault (`vault/_agency/brand/`)
3. Pull learning snapshot from SIO via `client.get_learning_snapshot()` -- contains win/loss patterns
4. Draft a personalized outreach email following these rules:
   - No em dashes -- ever
   - Plain English, no jargon
   - Confident and direct, not hedging
   - Reference specific findings from the Scouter report
   - Match to Voltage's relevant services
   - Keep it short (under 200 words for body)
5. Push draft to SIO:
```python
client.push_draft(lead_id, {
    "subject_line": "Personalized subject based on research...",
    "body": "Email body...",
    "service_tier": "B"  # or "A" based on lead quality
})
```

### 5. Complete Queue Item
If processing from the queue, mark the item complete:
```python
client.complete_queue_item(queue_id, summary="Researched and drafted")
```

### 6. Log to Vault
Append processing results to `vault/_forge/learnings/YYYY-MM-DD-lead-processing.md`:
```
- **HH:MM** | Lead: [name] ([company]) | Qualification: [qual] | Scouter: [done/skipped] | Ghostwriter: [done/skipped]
```

## Request Type Handling

| request_type | Qualification | Scouter | Ghostwriter |
|---|---|---|---|
| `full` | Yes | Yes | Yes |
| `scout` | Yes | Yes | No |
| `ghostwrite` | No | No (uses existing report) | Yes |

## Output Format

### Single Lead
```
## Lead Processing Complete

**Lead:** [First Last] at [Company]
**Qualification:** [Hot/Warm/Cold] -- [reason]
**Research:** [Summary of key findings]
**Draft:** [Subject line preview]
**SIO Status:** [Researched/Drafted]
```

### Multiple Leads
```
## Batch Processing Complete

| Lead | Company | Qualification | Research | Draft |
|------|---------|--------------|----------|-------|
| [name] | [company] | [qual] | Done | Done |

**Processed:** [N] leads
**Logged to:** vault/_forge/learnings/YYYY-MM-DD-lead-processing.md
```

## Rules
- Never fabricate research findings. Only report what web search actually finds.
- If a company website is unreachable, note it and proceed with whatever public info is available.
- Always check Krisp and vault before doing web research -- we may already know this lead.
- No em dashes in any drafted content.
- Respect the request_type -- don't ghostwrite if only scout was requested.
- If SIO is unreachable, report the error clearly. Don't fail silently.
- Log every processing run to the vault.
