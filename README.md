# The Forge

An AI-powered operating system for managing ad campaigns and executing complex tasks autonomously. Built on Claude Code with a structured markdown vault, 27 skills, MCP integrations, and a self-improvement loop.

**Note:** This is a sanitized public copy. All credentials, API tokens, client data, and personal information have been stripped. The architecture, skills, scripts, and vault structure are fully intact. See "What's Excluded" below for details on what the production system uses that isn't in this repo.

---

## Architecture Overview

```
the-forge/
  .claude/skills/          # 27 Claude Code skills (the brains)
  scripts/                 # Python/Bash automation scripts
  tools/                   # Self-contained tool projects
    ad-creative-studio/    # HTML-to-PNG ad creative pipeline
  dashboard/               # Local web dashboard (Node.js)
  vault/                   # Structured markdown knowledge base
  docs/plans/              # Implementation plans
  CLAUDE.md                # Master operating instructions
  FORGE-BUILD-SPEC.md      # Full build specification
```

## How It Works

The Forge operates through **slash commands** that invoke skills. Each skill reads from and writes to the vault, calls external APIs, and produces structured output. The operator (Jake) interacts entirely in plain English. Claude Code handles all code, debugging, and system management.

### Skill Categories

**Client Intelligence:**
- `/briefing [client]` -- Morning status briefing with metrics and flagged items
- `/performance-review [client]` -- Deep dive analysis with campaign-level data
- `/weekly-report [client]` -- Weekly summary with decision outcome tracking
- `/reflect [client]` -- Vault-only analysis for patterns, gaps, and risks

**Task Management:**
- `/create-ticket [client]` -- Create trackable work items with acceptance criteria
- `/check-tickets [client]` -- Advance all open tickets, flag blockers
- `/orchestrator [client] [goal]` -- Decompose complex goals into phased projects

**Decision Tracking:**
- `/save-decision [client]` -- Log decisions with reasoning and review dates
- `/score-decisions [client]` -- Auto-score decisions using 4D signal weighting
- `/extract-patterns [client]` -- Mine scored decisions for reusable patterns

**Content Production:**
- `/create-ad-creative [client]` -- Generate case study ad creatives (PNG)
- `/meta-ad-builder` -- Build Meta ads end-to-end from YouTube videos
- `/generate-report [client]` -- Client-facing HTML performance reports

**Communication:**
- `/check-inbox` -- Process emails, classify tasks, route to skills
- `/process-meeting [client]` -- Extract structured data from meeting notes
- `/krisp-sync` -- Sync meeting transcripts from Krisp MCP
- `/human-handoff` -- Structured handoff when human intervention needed

**Self-Improvement:**
- `/self-improve` -- Audit vault health, identify failure patterns, propose fixes
- `/capability-sprint` -- Search for new MCPs and tools, security scan, test
- `/regression-test` -- Run all skills against sandbox to catch regressions
- `/sandbox-test [skill]` -- Deep targeted testing of individual skills
- `/code-review` -- Codex CLI as quality manager for data accuracy and gaps

**Operations:**
- `/budget-check [project]` -- Track time/resource spend against allocation
- `/analyze-rulesets [client]` -- Compare rubric thresholds against outcomes
- `/process-lead` -- Process inbound leads through SIO pipeline

---

## The Vault (Knowledge Base)

The vault is the system's memory. All knowledge lives as plain markdown files with YAML frontmatter. This repo includes only the `_sandbox` test client. In production, there are 7 client folders.

### Structure

```
vault/
  _agency/              # Agency-wide knowledge
    playbooks/          # Reusable strategies and processes
    lessons/            # Cross-client learnings
    team/               # Team member profiles
    decisions/          # Agency-level decisions
    meetings/           # Internal meetings + special routing (e.g., ai-bro-time)
    tickets/            # Agency-level work items
  _clients/
    _sandbox/           # Test client (included in this repo)
      anomalies/        # Metric alerts outside acceptable ranges
      benchmarks/       # KPI targets and rubric thresholds
      brand/            # Brand voice, colors, logo, positioning
      decisions/        # Strategic decisions with reasoning and review dates
      lessons/          # Validated learnings from past decisions
      meetings/         # Client meeting notes with flagged action items
      pipeline/         # Lead/opportunity pipeline data
      projects/         # Multi-phase orchestrated projects
      snapshots/        # Periodic performance data captures
      stakeholders/     # Key contacts and their roles
      tickets/          # Active work items
    [client-slug]/      # One folder per real client (excluded from public repo)
  _forge/               # System self-improvement data
    access-control.md   # Role-based access control config
    inbox-config.md     # Email intake classification rules
    capability-log/     # Tool evaluation history
    improvement-queue/  # Proposed changes awaiting review
    learnings/          # Processing logs, test results
    patterns/           # Reusable patterns mined from decisions
    skills-archive/     # Evaluated tools with security scan results
  _templates/           # Templates for new notes and new clients
```

### Frontmatter Schema

Every vault file has standardized YAML frontmatter:

```yaml
---
type: [decision | lesson | benchmark | meeting | ticket | snapshot | ...]
client: [client-slug]
date: YYYY-MM-DD
status: [active | pending-review | archived | open | in-progress | closed]
source: [manual | browser-mcp | meta-review | meeting-processor | ...]
confidence: 0.0-1.0
importance: [low | medium | high]
tags: [relevant, tags]
related:
  - "[[wikilink]]"
---
```

### What the Vault Enables

- **Decision tracking with outcomes:** Every decision gets a review date. Weeks later, the 4D scoring system automatically evaluates how it performed using temporal decay, contextual similarity, outcome trust, and category success rates.
- **Pattern extraction:** The system mines scored decisions to find what works and what doesn't, saving reusable patterns.
- **Client isolation:** Each client's data stays in its own folder. Access control prevents cross-contamination.
- **Auto-save rules:** Anomalies and snapshots save automatically. Decisions and lessons require human approval.
- **Obsidian compatibility:** All internal references use `[[wikilinks]]`. The vault is designed to work with Obsidian + Nexus MCP for graph traversal and semantic search.

---

## What's Excluded (Production-Only)

This sanitized repo does not include:

| Component | What It Does | Why It's Excluded |
|-----------|-------------|-------------------|
| `.env` | Meta API tokens, Gmail app password, SIO credentials | Live API credentials |
| `.mcp.json` | MCP server connection config (Krisp, Nexus) | OAuth tokens |
| `vault/_clients/[real-clients]` | 6 real client folders with performance data, decisions, meetings | Client-sensitive business data |
| Ad account IDs | Meta Ads API account identifiers for each client | Client ad account access |
| `krisp-config.json` stakeholders | Real names, roles, and client mappings for meeting classification | Personal information |
| `tools/ad-creative-studio/projects/` | Generated ad creative projects with client logos and hero images | Client brand assets |

**To run your own instance:** Copy `.env.example` to `.env` and fill in your credentials. Copy `.mcp.json.example` to `.mcp.json` and configure your MCP servers. Run `scripts/bootstrap_client.sh [client-name]` to create a new client folder from the template.

---

## Ad Creative Pipeline

The `tools/ad-creative-studio/` is a self-contained Node.js tool that generates professional case study ad creatives:

1. Takes a `project.json` with case study data, hero image, and client logo
2. Renders HTML/CSS templates with design tokens (colors, typography, layout)
3. Exports to PNG via Puppeteer: 1080x1080 (feed) and 1080x1920 (story/reel)
4. Includes Facebook CTA safe zones for Story/Reel overlays
5. Supports batch generation and template variation (in progress)

The `/create-ad-creative` skill orchestrates this tool by pulling case study data from the vault or user input.

---

## External Integrations

| Integration | Protocol | Purpose |
|------------|----------|---------|
| Meta Ads API | REST (`.env` credentials) | Campaign management, ad creation, performance data |
| Gmail MCP | MCP server | Email intake, task routing, reply sending |
| Krisp MCP | MCP server (OAuth) | Meeting transcript sync, action item tracking |
| Nexus/Obsidian MCP | MCP server (local) | Semantic search, graph traversal over vault |
| Codex CLI | Git pre-commit hook | Automated code review on every commit |
| SIO Dashboard | REST API | Lead processing pipeline |

---

## Rubric Engine and 4D Scoring

Each client has performance rubrics defining tier thresholds (Healthy/Caution/Floor). The 4D scoring system automatically evaluates past decisions:

1. **Temporal decay** -- Recent signals weighted more (15-30 day half-life)
2. **Contextual lift** -- Similar conditions boost relevance
3. **Outcome trust** -- Improved decisions boosted 1.2x, worsened penalized 0.7x
4. **Category success** -- High-success categories get 1.15x boost

Scoring runs automatically during briefings, weekly reports, and performance reviews.

---

## Self-Improvement Loop

The Forge improves itself daily:

1. **Self-improve** -- Audit vault health, review processing logs, identify failure patterns, propose fixes
2. **Regression test** -- Run every skill against the sandbox client, grade results (PASS/PARTIAL/FAIL)
3. **Capability sprint** -- Search for new MCP servers and tools, security scan (10+ GitHub stars, updated within 6 months), test in sandbox, archive approved tools

Proposed structural changes go to `vault/_forge/improvement-queue/` for human review before implementation.

---

## Email Intake System

The Forge polls a dedicated Gmail inbox for task emails:

- **Auto-execute tier:** Read-only skills (briefing, reflect, check-tickets) run immediately and reply with results
- **Approval tier:** Write skills (save-decision, create-ticket) create a pending ticket and ask for approval
- **Escalation tier:** Live platform changes, money, credentials, or ambiguous requests create high-priority tickets

Classification uses keyword matching with negative keyword boundaries to prevent misrouting.

---

## Lead Processing Pipeline

A Windows-native pipeline for processing inbound leads:

1. **Lead poller** (Python daemon) -- Polls Meta Lead Ads API for new leads
2. **Lead watcher** (Python daemon) -- Watches for trigger files and invokes the Forge's `/process-lead` skill
3. **SIO client** -- Pushes enriched lead data to the SIO dashboard
4. **Scheduled task** -- Windows Task Scheduler launches both daemons at login

---

## Getting Started

```bash
# 1. Clone the repo
git clone https://github.com/BeastBossNasty/the-forge-public.git

# 2. Set up credentials
cp .env.example .env
cp .mcp.json.example .mcp.json
# Edit both files with your API keys and MCP config

# 3. Install dependencies
npm install
cd tools/ad-creative-studio && npm install && cd ../..

# 4. Create your first client
bash scripts/bootstrap_client.sh my-client

# 5. Start using skills
# In Claude Code: /briefing my-client
```

---

## License

Private project. This sanitized copy is shared for architecture review purposes only.
