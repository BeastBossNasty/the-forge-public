# Krisp Status

## Purpose
Quick health check on the Krisp MCP integration. Reports whether the MCP connection is active, recent sync history, and any unclassified meetings needing attention.

## Steps

1. **Check Krisp MCP connection:**
   - Attempt to use a Krisp MCP tool (e.g., list recent meetings or get current date/time)
   - If it works, report MCP as connected
   - If it fails, report MCP as disconnected and suggest running `/mcp` to reconnect (OAuth may have expired)

2. **Check for unclassified meetings:**
   - Read `vault/_forge/krisp-inbox/unclassified/` for any meeting files
   - Report count and list meeting titles
   - For each, suggest which client it might belong to based on content

3. **Recent sync history:**
   - Read recent processing logs from `vault/_forge/learnings/YYYY-MM-DD-krisp-processing.md`
   - Check the last 7 days for logs
   - Report: meetings synced recently, classification accuracy, any errors

4. **Vault meeting coverage:**
   - Count meeting notes with `source: krisp-mcp` or `source: krisp-webhook` across all client folders
   - Report total count and breakdown by client

## Output Format

### Krisp Integration Status

| Component | Status | Details |
|-----------|--------|---------|
| Krisp MCP | Connected/Disconnected | |
| Meetings This Week | N | [count from sync logs] |
| Unclassified | N | [list if any] |

### Recent Sync History
[Last 5 meetings synced with client classification and confidence]

### Vault Coverage
[Meeting note counts by client]

### Issues
[Any problems found -- disconnected MCP, stale unclassified meetings, missing stakeholders in config]

## Rules
- This is read-only. Never modify meeting notes or config from this skill.
- If MCP is disconnected, tell Jake to run `/mcp` to reconnect. Don't try to fix it automatically.
- If there are unclassified meetings, suggest classifications but don't auto-route them.
