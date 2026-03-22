---
type: lesson
client: _sandbox
date: 2026-02-24
status: active
source: manual
confidence: 0.8
importance: high
tags: [meta-ads, scaling, budget, lesson]
related:
  - "[[2026-02-10-scale-prospecting-50pct]]"
  - "[[performance-benchmarks]]"
---

# Lesson: Don't Scale Prospecting Above 20% Per Increment

## Origin
Extracted from the failed 50% budget scale decision on 2026-02-10.

## Lesson
Scaling prospecting spend more than 20% in a single increment reliably produces CPA spikes that take 7-14 days to recover from. The algorithm needs time to find efficient audiences at higher spend levels. Even when current performance looks strong, the 20% ceiling from the Meta Ads Playbook exists for a reason.

## Evidence
- 2026-02-10: Scaled 50% ($150 to $225/day). CPA spiked from $24 to $38 in 5 days. Took 17 days total to recover after reverting. ~$800 wasted.
- 2026-03-01: Scaled 20% ($150 to $180/day). CPA rose from $23 to $26 within 7 days -- within acceptable range. However, compounded by creative fatigue, CPA eventually exceeded threshold by day 14.

## Rule
- Never scale more than 20% per increment
- Wait at least 5-7 days between scale increments
- Do not scale if creative is older than 2 weeks (fatigue compounds scaling pressure)
- Confirm fresh creative is ready before or concurrent with any budget increase

## Applicability
All clients running Meta prospecting campaigns. Cross-client pattern: matches `aggressive-scaling-cpa-blowout` anti-pattern from Bowling and GGB.
