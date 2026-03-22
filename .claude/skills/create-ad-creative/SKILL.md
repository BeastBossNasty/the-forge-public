---
name: create-ad-creative
description: Generate case study ad creatives (static PNGs) from a case study + hero image, or from client vault data. Produces square (1080x1080) and vertical (1080x1920) formats with Facebook Story/Reel safe zones. Use this skill when the user wants to create ad creatives, build case study ads, generate ad images, make new creatives for a client, or says "build me an ad", "create a creative", "make an ad from this case study". Also triggers for "refresh the creatives" or "update the ad images".
---

# Create Ad Creative

Generate professional case study ad creatives from the Forge's self-contained ad-creative-studio tool. Produces square (1080x1080 feed) and vertical (1080x1920 story/reel) PNG formats, both with Facebook CTA safe zones.

## When to Use

- User uploads a case study PDF + hero image and wants ad creatives
- User wants to generate a case study from client vault data and turn it into ads
- User says "build me an ad", "create a creative", "make ads for [client]"
- User wants to refresh or update existing ad creatives

## Prerequisites

- Node.js installed
- Dependencies installed in `tools/ad-creative-studio/` (run `npm install` if needed)
- For vault-generated case studies: client must have snapshots and brand data in vault

## Inputs

The user provides (or you gather from conversation context):

| Input | Required | Description |
|-------|----------|-------------|
| client | yes | Client name or slug |
| mode | yes | "provided" (user gives case study data) or "vault" (generate from vault) |
| hero_image | yes | Path to hero image (JPG/PNG, 1080px+ wide recommended) |
| client_logo | yes | Path to client logo (PNG/SVG) |
| case_study_pdf | no | Path to case study PDF (for text extraction) |
| headline | conditional | Required if no PDF. The main headline. |
| summary | conditional | Required if no PDF. 1-2 sentence summary. |
| metrics | conditional | Required if no PDF. Array of {value, label} objects (3 recommended). |
| accent_color | no | Hex color override for the theme accent (default: derived from hero) |
| layout_mode | no | "standard" or "bold" (default: "standard") |
| cta | no | CTA button text (default: "Get A Free Audit") |

## Steps

### 1. Determine Mode and Gather Inputs

**Mode: provided** -- User has case study data (PDF or manual content) and a hero image.
- Confirm you have: hero image, client logo, headline, summary, metrics, and challenge
- If user provided a PDF, note its path for text extraction

**Mode: vault** -- Generate case study from client vault data.
- Read `vault/_clients/[client]/brand/brand-voice.md` for tone, colors, logo info
- Read `vault/_clients/[client]/benchmarks/performance-benchmarks.md` for KPI context
- Read latest snapshots from `vault/_clients/[client]/snapshots/` for real metrics
- Read recent decisions from `vault/_clients/[client]/decisions/` for strategic context
- Compose a case study with:
  - **Headline:** "[Key metric] [Timeframe] for [Client]" (e.g., "32% Revenue Growth In 90 Days For Wigs.com")
  - **Summary:** 1-2 sentences describing the strategy and result
  - **Challenge:** What problem was solved
  - **Metrics:** Pick 3 strongest from snapshots (use real numbers only, never hallucinate)
  - **CTA:** "Get A Free Audit" (default)
- Ask Jake to provide or approve a hero image (do NOT auto-select)

### 2. Create Project Directory

```bash
# Project name format: [client-slug]-[variant]
mkdir -p tools/ad-creative-studio/projects/[project-name]/input
mkdir -p tools/ad-creative-studio/projects/[project-name]/output
```

### 3. Copy Assets Into Project

Copy the hero image, client logo, and optional PDF into the project's `input/` directory.

```bash
cp [hero_image_path] tools/ad-creative-studio/projects/[project-name]/input/hero.[ext]
cp [client_logo_path] tools/ad-creative-studio/projects/[project-name]/input/client-logo.[ext]
# If PDF provided:
cp [pdf_path] tools/ad-creative-studio/projects/[project-name]/input/case-study.pdf
```

### 4. Generate project.json

Write the project configuration to `tools/ad-creative-studio/projects/[project-name]/input/project.json`:

```json
{
  "projectName": "[project-name]",
  "clientName": "[Client Name]",
  "designSource": {
    "url": "[client website or empty]",
    "fallbackSpec": "../../../shared/templates/pilothouse/template-spec.md",
    "referenceTemplate": "../../../shared/templates/pilothouse/template-base.html"
  },
  "assets": {
    "heroImage": "./hero.[ext]",
    "clientLogo": "./client-logo.[ext]",
    "voltageLogo": "../../../shared/assets/voltage-logo-transparent.png"
  },
  "caseStudy": {
    "pdfs": ["./case-study.pdf"],
    "overrides": {
      "headline": "[headline]",
      "summary": "[summary]",
      "challenge": "[challenge]",
      "metrics": [
        { "value": "[value]", "label": "[label]" },
        { "value": "[value]", "label": "[label]" },
        { "value": "[value]", "label": "[label]" }
      ],
      "cta": "[cta text]",
      "badge": "Case Study"
    }
  },
  "themeOverrides": {},
  "creativeOptions": {
    "layoutMode": "[standard|bold]",
    "clientLogoVariant": "default",
    "squareHeroPosition": "center center",
    "verticalHeroPosition": "center center"
  },
  "outputDir": "../output"
}
```

If accent_color was provided, add it to themeOverrides:
```json
"themeOverrides": {
  "accent": "#hexcolor",
  "accentSoft": "#lighter-variant"
}
```

If a light logo variant is provided, add `clientLogoLight` to assets and set `clientLogoVariant` to "light".

Remove the `pdfs` array from caseStudy if no PDF was provided.

### 5. Run the Build

```bash
cd tools/ad-creative-studio && node src/cli.mjs build --project projects/[project-name]/input/project.json
```

This generates:
- `projects/[project-name]/output/preview-[project-name].html` -- Interactive preview
- `projects/[project-name]/output/report-[project-name].json` -- Build metadata

Check the output for warnings (e.g., hero image too small) and report them to Jake.

### 6. Export PNGs

```bash
cd tools/ad-creative-studio && node src/export-pngs.mjs --project [project-name]
```

This generates:
- `projects/[project-name]/output/[project-name]-square-1080x1080.png`
- `projects/[project-name]/output/[project-name]-vertical-1080x1920.png`
- Copies to `exports/[date]/` for easy access

### 7. Present Results

Show Jake:
- File paths and sizes for all exported PNGs
- Any build warnings
- The export directory path for easy access
- Remind that these are ready to upload to Meta Ads Manager (the creative field on existing ads is immutable via API -- must create new ads + pause old ones)

## Rules

- **Never hallucinate metrics.** Only use real numbers from vault snapshots or user-provided data.
- **Never auto-select hero images.** Always ask Jake to provide or approve the hero.
- **Always use overrides** in project.json even if a PDF is provided. The overrides guarantee the exact content appears in the ad.
- **Check hero image dimensions.** Warn if under 1080px wide.
- **All vertical ads include the 280px bottom safe zone** for Facebook Story/Reel CTA overlay. This is built into the template.
- **No em dashes** in any generated content.
- **Project names** should be lowercase, hyphenated slugs: `[client]-[variant]` (e.g., "truniagen-q1-results", "bella-luna-holiday-2026").

## Output Format (Console)

```
Ad Creative Generated: [project-name]

Files:
  Square (1080x1080):  [path] ([size]KB)
  Vertical (1080x1920): [path] ([size]KB)

Export folder: tools/ad-creative-studio/exports/[date]/

Warnings: [any build warnings or "None"]

Ready to upload to Meta Ads Manager.
```
