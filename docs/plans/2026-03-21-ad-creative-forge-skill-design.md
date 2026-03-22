# Ad Creative Pipeline -- Forge Skill Design

**Date:** 2026-03-21
**Status:** Approved
**Approach:** Layered (Tool + Skill)

## Architecture

Two layers, cleanly separated:

1. **Tool layer** (`tools/ad-creative-studio/`) -- The build engine. No Forge/vault awareness. Takes a project.json, produces HTML previews and PNG exports.
2. **Skill layer** (`skills/create-ad-creative/SKILL.md`) -- The orchestrator. Reads vault data, assembles project.json, calls the tool, collects outputs.

## Tool Layer

**Location:** `tools/ad-creative-studio/`

```
tools/ad-creative-studio/
  src/
    cli.mjs                    # Build engine (from codex-html-ad-maker)
    export-pngs.mjs            # Puppeteer PNG exporter (refactored for CLI args)
  shared/
    templates/pilothouse/
      template-spec.md         # Design token specification
      template-base.html       # Base HTML template
    assets/
      voltage-logo-transparent.png
  projects/                    # Generated project folders
    [project-name]/
      input/
        project.json
        hero.jpg
        client-logo.png
      output/
        preview-[name].html
        report-[name].json
        [name]-square-1080x1080.png
        [name]-vertical-1080x1920.png
  exports/                     # Consolidated PNG exports
  package.json                 # Dependencies: html2canvas, puppeteer, pdf-parse
```

**Commands:**
- `node src/cli.mjs build --project <path-to-project.json>` -- Generate preview HTML + report JSON
- `node src/export-pngs.mjs --project <project-name>` -- Export PNGs via Puppeteer
- Future: `node src/cli.mjs video --project <path-to-project.json>` -- CSS animation video

## Skill Layer

**Location:** `skills/create-ad-creative/SKILL.md`
**Trigger:** `/create-ad-creative [client]`

### Two Modes

**Mode 1: Case study provided**
Jake uploads a PDF + hero image. Skill extracts case study data, builds project.json, runs pipeline.

**Mode 2: Generate from vault**
Skill reads client vault (brand voice, snapshots, benchmarks, decisions), assembles a case study from real performance data. Prompts Jake for hero image.

### Skill Steps

1. Identify client, check vault for brand data (colors, logo, voice)
2. Get case study content (PDF upload, manual overrides, or vault generation)
3. Get hero image (uploaded or prompt Jake)
4. Assemble project.json with all config
5. Run `cli.mjs build` to generate preview HTML
6. Run `export-pngs.mjs` to export PNGs
7. Copy PNGs to consolidated exports folder
8. Present results with file paths and sizes

### project.json Schema

```json
{
  "projectName": "client-slug-variant",
  "clientName": "Client Name",
  "designSource": {
    "url": "https://client-website.com",
    "fallbackSpec": "../../shared/templates/pilothouse/template-spec.md",
    "referenceTemplate": "../../shared/templates/pilothouse/template-base.html"
  },
  "assets": {
    "heroImage": "./hero.jpg",
    "clientLogo": "./client-logo.png",
    "voltageLogo": "../../shared/assets/voltage-logo-transparent.png"
  },
  "caseStudy": {
    "pdfs": ["./case-study.pdf"],
    "overrides": {
      "headline": "...",
      "summary": "...",
      "challenge": "...",
      "metrics": [
        { "value": "+X%", "label": "Metric" }
      ],
      "cta": "Get A Free Audit",
      "badge": "Case Study"
    }
  },
  "themeOverrides": {
    "accent": "#hexcolor",
    "accentSoft": "#hexcolor"
  },
  "creativeOptions": {
    "layoutMode": "standard|bold",
    "clientLogoVariant": "default|light",
    "squareHeroPosition": "center center",
    "verticalHeroPosition": "center center"
  },
  "outputDir": "../output"
}
```

## Out of Scope (Future)

- Auto-uploading PNGs to Meta (separate skill)
- Video ads (Approach A: CSS animation + Puppeteer recording -- next phase)
- Design scraping from client websites (existing skill)

## Implementation Plan

1. Copy tool from codex repo to `tools/ad-creative-studio/`
2. Refactor export-pngs.mjs to accept CLI args (not hardcoded project list)
3. Install Puppeteer + deps via package.json
4. Write SKILL.md for create-ad-creative
5. Test end-to-end with sandbox client
