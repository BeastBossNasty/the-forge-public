---
name: meta-ad-builder
description: Build Meta ads end-to-end from YouTube videos. Downloads videos via yt-dlp, uploads to Meta as ad creatives, creates ads with copy/headlines/CTAs in specified ad sets, all PAUSED for human review. Use this skill whenever the user wants to create Meta ads from YouTube videos, set up ad creatives from video URLs, or build out ad sets with video content. Also triggers when the user says "build the ads", "upload the videos", "create the creatives", or wants to go from YouTube links to live-ready Meta campaigns.
---

# Meta Ad Builder

Build Meta ads from YouTube video URLs. Downloads videos, uploads them as ad creatives via the Meta Marketing API, creates ads with specified copy, and leaves everything PAUSED for human review.

## When to Use

- User has YouTube video URLs and wants them turned into Meta ads
- Ad sets already exist (PAUSED) and need creatives/ads added
- User says "build the ads", "upload the creatives", "create ads from these videos"

## Prerequisites

- `yt-dlp` installed (via `python3 -m yt_dlp`)
- Meta Ads API credentials in `.env` (META_ADS_ACCESS_TOKEN, META_GRAPH_API_VERSION)
- Target ad sets must already exist in the Meta account

## Inputs

The user provides (or you gather from conversation context):

| Input | Required | Description |
|-------|----------|-------------|
| client | yes | Client slug (vault folder name) |
| ad_account_id | yes | Meta ad account ID (e.g., act_EXAMPLE_ACCOUNT_ID) |
| videos | yes | Array of video objects (see below) |

Each video object:
```
{
  "youtube_url": "https://youtu.be/xxxxx",
  "label": "short-description-for-filename",
  "ad_set_id": "the ad set this video goes into",
  "primary_text": "The main ad body copy",
  "headline": "The headline",
  "description": "Optional description line",
  "cta": "SHOP_NOW | LEARN_MORE | SIGN_UP | etc.",
  "destination_url": "https://example.com/product-page",
  "ad_name": "Human-readable ad name"
}
```

## Steps

### 1. Download Videos

For each video URL, run the download script:

```bash
python3 scripts/meta_ad_builder.py download \
  --url "YOUTUBE_URL" \
  --output "vault/_clients/[client]/creative/[label].mp4" \
  --max-duration 180
```

The script downloads the best quality MP4 up to 1080p (Meta's recommended max). Videos over 3 minutes are flagged but still downloaded -- the user may want to cut them.

Save videos to `vault/_clients/[client]/creative/` with descriptive filenames.

### 2. Upload Videos to Meta

For each downloaded video, upload as an ad creative:

```bash
python3 scripts/meta_ad_builder.py upload \
  --account "AD_ACCOUNT_ID" \
  --file "vault/_clients/[client]/creative/[label].mp4" \
  --title "VIDEO_TITLE"
```

This returns a `video_id`. Save it -- you need it for creating ads.

Video upload is async on Meta's side. The script polls until processing is complete (up to 5 minutes per video). If a video fails processing, flag it and continue with the rest.

### 3. Create Ads

For each video with a successful upload, create an ad in the specified ad set:

```bash
python3 scripts/meta_ad_builder.py create-ad \
  --account "AD_ACCOUNT_ID" \
  --ad-set-id "AD_SET_ID" \
  --video-id "VIDEO_ID" \
  --page-id "PAGE_ID" \
  --ad-name "AD_NAME" \
  --primary-text "PRIMARY_TEXT" \
  --headline "HEADLINE" \
  --description "DESCRIPTION" \
  --cta "CTA_TYPE" \
  --url "DESTINATION_URL" \
  --status PAUSED
```

All ads are created PAUSED. The user reviews in Ads Manager before activating.

### 4. Report Results

After all operations, output a summary table:

| Video | Download | Upload | Ad Created | Ad Set |
|-------|----------|--------|------------|--------|
| label | OK/FAIL | video_id or FAIL | ad_id or FAIL | ad_set_name |

Flag any failures for manual follow-up. Save the summary to the client's pipeline folder.

## Rules

- NEVER create ads in ACTIVE status. Always PAUSED.
- If a video download fails, skip it and continue with the rest. Don't block the whole batch.
- If a video upload fails or times out, flag it and move on.
- The Facebook Page ID is required for creating ads. Get it from the ad account or ask the user.
- Meta accepts MP4, MOV, or GIF. We default to MP4 via yt-dlp.
- Max video file size for Meta: 4GB. Max duration: 240 minutes (but keep ads under 3 min).
- Always save downloaded videos to the vault so they can be reused.
- Video thumbnails require `image_hash` -- after uploading, fetch the video's thumbnail hash before creating the ad creative. Without it, creative creation fails.
- **Attribution:** Always set `attribution_spec` explicitly on ad sets at creation time. The API defaults to 7-day click only, which usually doesn't match the account standard. Check the account's existing active campaigns and match their attribution window (typically 7dc+1dv+1dev).
- **Advantage+ creative enhancements:** Opt out of `standard_enhancements` via `degrees_of_freedom_spec` on the ad unless Jake says otherwise. This prevents Meta from adding music, visual filters, or AI-generated text to the creative.
- **yt-dlp on Windows:** Use `python3 -m yt_dlp` (not `yt-dlp` directly). Requires ffmpeg in PATH for merging video+audio streams. ffmpeg location: `C:/ProgramData/chocolatey/bin/ffmpeg.exe`.

## CTA Types (Meta)

Valid values for the `cta` field:
SHOP_NOW, LEARN_MORE, SIGN_UP, BOOK_TRAVEL, CONTACT_US, DOWNLOAD, GET_OFFER, GET_QUOTE, SUBSCRIBE, WATCH_MORE, APPLY_NOW, ORDER_NOW, GET_DIRECTIONS, MESSAGE_PAGE, CALL_NOW, OPEN_LINK
