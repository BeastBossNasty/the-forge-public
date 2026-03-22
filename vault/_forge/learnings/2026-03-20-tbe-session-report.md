---
type: lesson
date: 2026-03-20
status: active
source: manual
importance: high
tags: [tbe, session-report, meta-ads, onboarding, campaign-launch]
related:
  - "[[2026-03-20-tbe-meta-onboarding]]"
  - "[[2026-03-20-weekend-test-launch]]"
  - "[[2026-03-20-account-audit]]"
  - "[[2026-03-20-ugc-creative-strategy]]"
---

# Session Report -- TBE Onboarding & Campaign Launch (March 20, 2026)

## What Happened

TBE deal closed. Jake is now the Meta Ads manager for Total Body Experts (act_EXAMPLE_ACCOUNT_ID) and Studio Cycles (act_EXAMPLE_ACCOUNT_ID). This session covered the full onboarding from deal closure to live campaigns in a single day.

## Completed Work

### Phase 1: Account Audits
- **TBE account:** 157 campaigns, only 2 actively spending (~$138/day). Account is messy but not broken. "Marc Videos - Test" hit 10.8x ROAS on $378 -- the signal that UGC works. "SF - Commercial Lead DLM Test" is well-structured at $23.64 CPL (target: $50). Gianluca manages this campaign and it's in learning phase -- hands off.
- **Studio Cycles account:** 54 campaigns, $0 spend across all time windows. Completely dormant. Blank slate for later.
- **Creative inventory:** 8 Marc videos cataloged from YouTube (3 firefighter, 5 Revolver Mini comparisons).
- **Tracking verified:** Pixel 1932296090178949 active and firing.

### Phase 2: Campaign Build & Launch
- **Prospecting campaign** (CBO $70/day): 2 ad sets (FF - Firefighters & Family, Mini - Home Gym & Stair Climber), 3 ads each = 6 ads total
- **Retargeting campaign** (ABO $20/day): 1 ad set (RT - Site Visitors & Video Viewers), 3 ads
- **Total: 9 ads live, $90/day**
- Attribution: 7-day click + 1-day view + 1-day engaged view (matching account standard)
- Advantage+ creative enhancements: opted out (standard_enhancements OPT_OUT)
- All videos downloaded via yt-dlp, uploaded via Meta API, ads created via API

### Campaign IDs (Current/Live)
- Prospecting: 120243259910930469
  - FF ad set: 120243259911600469
  - Mini ad set: 120243259912290469
- Retargeting: 120243259911130469
  - RT ad set: 120243259912630469

### Creative IDs (Reusable)
- FF Honor Respect Courage: creative 1621910235745171, video 946879334495191
- FF Firefighter Discounts: creative 964746419841700, video 902946419315691
- FF Stations Choose StairMaster: creative 958272379992957, video 1308280937879952
- Mini Marc Comparison: creative 794388516599142, video 1433809928498064
- Mini Michael Review: creative 1236288431922966, video 1746406726743488
- Mini Marc Unboxing: creative 1478003026939710, video 26213622334959078

### Communications
- Email drafted and sent to Marc responding to his questions about Mini product page, firefighter strategy, and Gianluca's commercial lead spend
- Email reply-all'd off Gianluca's thread confirming hands-off on his campaign, presenting full account budget picture ($180/day total)

### Tickets & Docs Created
- `vault/_clients/tbe/tickets/2026-03-20-ugc-creative-strategy.md` -- 7 script concepts for Marc CEO short-form UGC, filming guidelines, delivery specs
- `vault/_clients/tbe/creative/meta-video-format-guide.md` -- Video format standards for Gianluca (9:16 priority, 1:1, 16:9)
- `vault/_clients/tbe/decisions/2026-03-20-social-management-deal-closed.md` -- Deal closure record
- `vault/_clients/tbe/snapshots/2026-03-20-account-audit.md` -- Full TBE account audit
- `vault/_clients/tbe/snapshots/2026-03-20-studio-cycles-account-audit.md` -- Studio Cycles audit
- `vault/_clients/tbe/snapshots/2026-03-20-creative-inventory.md` -- Video catalog
- `vault/_clients/tbe/pipeline/2026-03-20-weekend-test-launch.md` -- Launch plan with full ad copy

### Skill Built
- `.claude/skills/meta-ad-builder/` -- End-to-end YouTube-to-Meta-ad pipeline (download, upload, create)

### Knowledge Base Updates
- `CLAUDE.md` -- Added Meta Ads API rules (attribution, enhancements, PAUSED default)
- `memory/project_tbe_onboarding.md` -- TBE context, team, strategy notes
- Meta-ad-builder SKILL.md -- Added lessons on thumbnails, attribution, yt-dlp Windows, enhancements

## Lessons Learned (API)

1. **Attribution must be set explicitly at ad set creation.** The API defaults to 7-day click only. Always pass `attribution_spec` matching the account's existing campaigns. Cannot be changed after creation.
2. **`is_draft=true` does not work via API.** Everything created via API is immediately published. Drafts are an Ads Manager UI concept only.
3. **Video creatives require `image_hash` for thumbnails.** Upload the video first, fetch its thumbnail hash, then pass it when creating the creative. Without it, creative creation fails.
4. **Advantage+ audience requires age_min <= 25 and age_max >= 65.** Narrower age ranges fail validation.
5. **Interest targeting for firefighters is extremely limited on Meta.** Only "Emergency management" is relevant. Advantage+ expansion does the heavy lifting.
6. **CBO campaigns need `bid_strategy=LOWEST_COST_WITHOUT_CAP` set explicitly** or they default to `LOWEST_COST_WITH_BID_CAP` which requires a bid amount.
7. **ABO campaigns need `is_adset_budget_sharing_enabled=false`** at campaign creation.
8. **yt-dlp on Windows:** Must use `python3 -m yt_dlp`. Requires ffmpeg for merging streams (installed at `C:/ProgramData/chocolatey/bin/ffmpeg.exe`).

### Codex Review (End of Session)
Codex CLI found 6 issues (3 P1, 2 P2, 1 P3). All fixed. See `vault/_forge/learnings/2026-03-20-code-review.md` for full details.
- meta_ad_builder.py: double JSON-encoded CTA (P1), makedirs crash on bare filename (P3)
- dashboard/api/meta-api.js: 1-day range including today's partial data (P1), daily charts ignoring attribution window (P1), hardcoded 30-day limit on charts (P2), campaign pagination capped at 50 rows (P2)

## Next Steps (For Next Session)

1. **48-hour check-in** on campaign performance (earliest meaningful data ~March 22)
2. **7-day performance snapshot** (March 27) -- full analysis, compare FF vs Mini, prospecting vs retargeting
3. **Marc's response on UGC scripts** -- follow up on filming guide + script package
4. **Jamil's firefighter landing page** -- when ready, swap FF ad URLs from homepage to dedicated page
5. **Marc's feedback on Revolver Mini product page** -- any strengthening needed?
6. **Gianluca's commercial lead campaign** -- monitor alongside ours, do not touch
7. **Creative inventory completion** -- full YouTube channel audit still pending
8. **Phase 3-4 tickets** all pending (strategy docs, full restructure plan)

## Strategic Context

- Start small with weekend tests. Full 9-campaign restructure plan stays in back pocket.
- Marc's talk-to-camera UGC is the creative edge. 10.8x ROAS vs 0.63x account average.
- The UGC creative strategy ticket has 7 script concepts ready for Marc -- this is the biggest lever.
- Gianluca's Commercial Lead campaign is performing well ($23.64 CPL) -- leave it alone.
- Studio Cycles is dormant -- opportunity for later once TBE is stabilized.
