---
type: decision
client: _sandbox
date: 2025-12-01
status: active
source: manual
confidence: 0.85
importance: high
four_d_score: improved
patterns_extracted: false
tags: [meta-ads, campaign-structure, consolidation]
review_date: 2026-01-15
last_reviewed: 2026-03-19
---

# Decision: Consolidate from 8 Campaigns to 3

**Decision:** Merged 8 fragmented campaigns into 3 consolidated CBO campaigns: Prospecting Broad, Prospecting Interest, Retargeting.

**Reasoning:**
8 campaigns were competing in the same auctions. CPMs were inflated, learning phase resets were constant, and budget was spread too thin. The [[meta-ads-playbook]] recommends 2-4 campaigns max for accounts spending under $500/day. Current spend was $200/day across 8 campaigns (~$25/day each -- well below Meta's recommended minimum).

**Expected outcome:**
CPA should drop 15-25% within 2 weeks as the algorithm has larger data pools per campaign. CPMs should normalize. Learning phase resets should stop.

**Actual outcome:**
CPA dropped from $31 to $24 within 10 days (23% improvement). ROAS improved from 3.2x to 4.6x. Stabilized by week 3. The consolidation removed structural drag and let the algorithm optimize effectively.

**Review date:** 2026-01-15

Related: [[performance-benchmarks]], [[meta-ads-playbook]]
