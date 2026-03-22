import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import fsSync from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const HELP_TEXT = `
Usage:
  node src/cli.mjs build --project ../projects/manduka/input/project.json
  node src/cli.mjs inspect --project ../projects/manduka/input/project.json
`;

const HTML2CANVAS_BUNDLE = loadBrowserBundle('html2canvas/dist/html2canvas.min.js');

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));

  if (!command || flags.help) {
    console.log(HELP_TEXT.trim());
    return;
  }

  const projectFlag = flags.project || flags.p;
  if (!projectFlag) {
    throw new Error('Missing --project flag.');
  }

  const projectPath = path.resolve(process.cwd(), projectFlag);

  if (command === 'build') {
    const result = await buildProject(projectPath);
    console.log(JSON.stringify({
      project: result.projectName,
      previewHtml: result.previewPath,
      reportJson: result.reportPath,
      warnings: result.warnings
    }, null, 2));
    return;
  }

  if (command === 'inspect') {
    const summary = await inspectProject(projectPath);
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};

  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token.startsWith('--')) {
      continue;
    }

    const key = token.slice(2);
    const next = rest[index + 1];
    if (!next || next.startsWith('--')) {
      flags[key] = true;
      continue;
    }

    flags[key] = next;
    index += 1;
  }

  return { command, flags };
}

function loadBrowserBundle(modulePath) {
  try {
    return escapeInlineScript(fsSync.readFileSync(require.resolve(modulePath), 'utf8'));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Missing required browser bundle "${modulePath}". Run npm install in ad-creative-studio/tool. ${message}`);
  }
}

async function inspectProject(projectPath) {
  const project = await loadProject(projectPath);
  const assets = await loadAssets(project);
  const design = await deriveDesignTheme(project, assets);
  const caseStudy = await extractCaseStudy(project);

  return {
    projectName: project.projectName,
    design,
    assets: assets.map(({ role, sourcePath, mimeType, declaredExtension, detectedFormat, validationStatus, width, height, warnings }) => ({
      role,
      sourcePath,
      mimeType,
      declaredExtension,
      detectedFormat,
      validationStatus,
      width,
      height,
      warnings
    })),
    caseStudy: {
      headline: caseStudy.headline,
      summary: caseStudy.summary,
      metrics: caseStudy.metrics,
      challenge: caseStudy.challenge,
      quote: caseStudy.quote,
      warnings: caseStudy.warnings,
      pdfs: caseStudy.pdfs
    }
  };
}

async function buildProject(projectPath) {
  const project = await loadProject(projectPath);
  const assets = await loadAssets(project);
  const [design, caseStudy] = await Promise.all([
    deriveDesignTheme(project, assets),
    extractCaseStudy(project)
  ]);

  const warnings = [
    ...design.warnings,
    ...caseStudy.warnings,
    ...assets.flatMap((asset) => asset.warnings)
  ];

  const outputDir = path.resolve(path.dirname(projectPath), project.outputDir || 'build');
  await fs.mkdir(outputDir, { recursive: true });

  const previewHtml = renderPreviewPage({ project, design, assets, caseStudy, warnings });
  const report = {
    generatedAt: new Date().toISOString(),
    projectName: project.projectName,
    source: {
      url: project.designSource.url,
      fallbackSpec: project.designSource.fallbackSpec,
      referenceTemplate: project.designSource.referenceTemplate
    },
    warnings,
    design,
    caseStudy,
    assets: assets.map(({ role, sourcePath, mimeType, declaredExtension, detectedFormat, validationStatus, width, height, warnings: assetWarnings }) => ({
      role,
      sourcePath,
      mimeType,
      declaredExtension,
      detectedFormat,
      validationStatus,
      width,
      height,
      warnings: assetWarnings
    }))
  };

  const previewPath = path.join(outputDir, `preview-${project.projectName}.html`);
  const reportPath = path.join(outputDir, `report-${project.projectName}.json`);

  await fs.writeFile(previewPath, previewHtml, 'utf8');
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2), 'utf8');

  return {
    projectName: project.projectName,
    previewPath,
    reportPath,
    warnings
  };
}

async function loadProject(projectPath) {
  const raw = JSON.parse(await fs.readFile(projectPath, 'utf8'));
  const projectDir = path.dirname(projectPath);
  const projectName = slugify(raw.projectName || raw.clientName || path.basename(projectDir));

  if (!raw.clientName) {
    throw new Error('Project config requires a clientName.');
  }

  return {
    projectPath,
    projectDir,
    projectName,
    clientName: raw.clientName,
    designSource: {
      url: raw.designSource?.url || '',
      fallbackSpec: resolveOptionalPath(projectDir, raw.designSource?.fallbackSpec),
      referenceTemplate: resolveOptionalPath(projectDir, raw.designSource?.referenceTemplate)
    },
    assets: {
      heroImage: resolveRequiredPath(projectDir, raw.assets?.heroImage, 'assets.heroImage'),
      clientLogo: resolveRequiredPath(projectDir, raw.assets?.clientLogo, 'assets.clientLogo'),
      clientLogoLight: resolveOptionalPath(projectDir, raw.assets?.clientLogoLight),
      voltageLogo: resolveRequiredPath(projectDir, raw.assets?.voltageLogo, 'assets.voltageLogo')
    },
    caseStudy: {
      pdfs: (raw.caseStudy?.pdfs || []).map((pdfPath) => resolveRequiredPath(projectDir, pdfPath, 'caseStudy.pdfs[]')),
      overrides: raw.caseStudy?.overrides || {}
    },
    outputDir: raw.outputDir || 'build',
    themeOverrides: raw.themeOverrides || {},
    brandColors: raw.brandColors || {},
    creativeOptions: normalizeCreativeOptions(raw.creativeOptions || {})
  };
}

function normalizeCreativeOptions(raw) {
  const heroPosition = sanitizeCssPosition(raw.heroPosition, 'center center');
  return {
    clientLogoVariant: raw.clientLogoVariant === 'light' ? 'light' : 'default',
    layoutMode: raw.layoutMode === 'bold' ? 'bold' : 'standard',
    heroPosition,
    squareHeroPosition: sanitizeCssPosition(raw.squareHeroPosition, heroPosition),
    verticalHeroPosition: sanitizeCssPosition(raw.verticalHeroPosition, heroPosition)
  };
}

function sanitizeCssPosition(value, fallback) {
  if (!value || typeof value !== 'string') {
    return fallback;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return fallback;
  }

  return /^[a-z0-9.%\s-]+$/i.test(trimmed) ? trimmed : fallback;
}

function resolveRequiredPath(baseDir, value, fieldName) {
  if (!value) {
    throw new Error(`Missing required config field: ${fieldName}`);
  }
  return path.resolve(baseDir, value);
}

function resolveOptionalPath(baseDir, value) {
  if (!value) {
    return '';
  }
  return path.resolve(baseDir, value);
}

async function loadAssets(project) {
  const assets = [
    await loadAsset('heroImage', project.assets.heroImage),
    await loadAsset('clientLogo', project.assets.clientLogo),
    await loadAsset('voltageLogo', project.assets.voltageLogo)
  ];

  if (project.assets.clientLogoLight) {
    assets.push(await loadAsset('clientLogoLight', project.assets.clientLogoLight));
  }

  return assets;
}

async function loadAsset(role, sourcePath) {
  const extension = path.extname(sourcePath).toLowerCase();
  const buffer = await fs.readFile(sourcePath);
  const detectedFormat = sniffImageFormat(buffer, extension);
  validateAssetFormat(role, detectedFormat, sourcePath);
  const mimeType = mimeFromFormat(detectedFormat);
  const meta = detectedFormat === 'svg'
    ? parseSvgMeta(buffer.toString('utf8'))
    : detectedFormat === 'png'
      ? parsePngMeta(buffer)
      : parseJpegMeta(buffer);

  const warnings = [];
  if (role === 'heroImage' && meta.width && meta.width < 1080) {
    warnings.push(`Hero image is only ${meta.width}px wide. A wider source will export more cleanly.`);
  }
  if (!isExtensionCompatible(extension, detectedFormat)) {
    warnings.push(`${role} is named ${extension || 'without an extension'} but contains ${formatLabel(detectedFormat)} data.`);
  }

  return {
    role,
    sourcePath,
    mimeType,
    declaredExtension: extension,
    detectedFormat,
    validationStatus: 'validated',
    width: meta.width,
    height: meta.height,
    warnings,
    buffer,
    dataUri: `data:${mimeType};base64,${buffer.toString('base64')}`
  };
}

function sniffImageFormat(buffer, extension) {
  if (isSvgBuffer(buffer)) {
    return 'svg';
  }
  if (isPngBuffer(buffer)) {
    return 'png';
  }
  if (isJpegBuffer(buffer)) {
    return 'jpeg';
  }

  if (extension === '.svg') return 'svg';
  if (extension === '.png') return 'png';
  if (extension === '.jpg' || extension === '.jpeg') return 'jpeg';
  return '';
}

function validateAssetFormat(role, detectedFormat, sourcePath) {
  if (!detectedFormat) {
    throw new Error(`Unsupported asset format for ${role}: ${sourcePath}`);
  }

  if (role === 'heroImage') {
    if (!['png', 'jpeg', 'svg'].includes(detectedFormat)) {
      throw new Error(`Hero image must be PNG, JPEG, or SVG: ${sourcePath}`);
    }
    return;
  }

  if (!['png', 'svg'].includes(detectedFormat)) {
    throw new Error(`${humanizeAssetRole(role)} must be a real PNG or SVG. ${sourcePath} contains ${formatLabel(detectedFormat)} data.`);
  }
}

function humanizeAssetRole(role) {
  switch (role) {
    case 'clientLogo':
      return 'Client logo';
    case 'clientLogoLight':
      return 'Client light logo';
    case 'voltageLogo':
      return 'Voltage logo';
    case 'heroImage':
      return 'Hero image';
    default:
      return role;
  }
}

function mimeFromFormat(format) {
  switch (format) {
    case 'png':
      return 'image/png';
    case 'jpeg':
      return 'image/jpeg';
    case 'svg':
      return 'image/svg+xml';
    default:
      return '';
  }
}

function formatLabel(format) {
  switch (format) {
    case 'png':
      return 'PNG';
    case 'jpeg':
      return 'JPEG';
    case 'svg':
      return 'SVG';
    default:
      return 'unknown';
  }
}

function isExtensionCompatible(extension, detectedFormat) {
  if (detectedFormat === 'jpeg') {
    return extension === '.jpg' || extension === '.jpeg';
  }
  if (detectedFormat === 'png') {
    return extension === '.png';
  }
  if (detectedFormat === 'svg') {
    return extension === '.svg';
  }
  return false;
}

function isPngBuffer(buffer) {
  return buffer.length >= 8
    && buffer[0] === 0x89
    && buffer[1] === 0x50
    && buffer[2] === 0x4E
    && buffer[3] === 0x47
    && buffer[4] === 0x0D
    && buffer[5] === 0x0A
    && buffer[6] === 0x1A
    && buffer[7] === 0x0A;
}

function isJpegBuffer(buffer) {
  return buffer.length >= 3
    && buffer[0] === 0xFF
    && buffer[1] === 0xD8
    && buffer[2] === 0xFF;
}

function isSvgBuffer(buffer) {
  const text = buffer.toString('utf8', 0, Math.min(buffer.length, 512)).replace(/^\uFEFF/, '').trimStart().toLowerCase();
  return text.startsWith('<svg') || (text.startsWith('<?xml') && text.includes('<svg'));
}

function parsePngMeta(buffer) {
  if (buffer.length < 24) {
    return { width: 0, height: 0 };
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

function parseJpegMeta(buffer) {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xFF) {
      offset += 1;
      continue;
    }

    const marker = buffer[offset + 1];
    const size = buffer.readUInt16BE(offset + 2);
    const isFrame = marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
    if (isFrame) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7)
      };
    }

    offset += 2 + size;
  }

  return { width: 0, height: 0 };
}

function parseSvgMeta(svgText) {
  const widthMatch = svgText.match(/width=["']([\d.]+)(px)?["']/i);
  const heightMatch = svgText.match(/height=["']([\d.]+)(px)?["']/i);
  const viewBoxMatch = svgText.match(/viewBox=["']([\d.\s-]+)["']/i);

  let width = widthMatch ? Number(widthMatch[1]) : 0;
  let height = heightMatch ? Number(heightMatch[1]) : 0;
  if ((!width || !height) && viewBoxMatch) {
    const viewBoxParts = viewBoxMatch[1].trim().split(/\s+/).map(Number);
    width = width || viewBoxParts[2] || 0;
    height = height || viewBoxParts[3] || 0;
  }

  return { width, height };
}

async function deriveDesignTheme(project, assets) {
  const warnings = [];
  const payloads = [];

  if (project.designSource.url) {
    try {
      const { html, cssBlocks } = await fetchDesignPayload(project.designSource.url);
      payloads.push(html, ...cssBlocks);
    } catch (error) {
      warnings.push(`Could not fetch ${project.designSource.url}. Falling back to local template spec.`);
    }
  }

  if (project.designSource.fallbackSpec) {
    try {
      payloads.push(await fs.readFile(project.designSource.fallbackSpec, 'utf8'));
    } catch (error) {
      warnings.push(`Could not read fallback spec: ${project.designSource.fallbackSpec}`);
    }
  }

  if (project.designSource.referenceTemplate) {
    try {
      payloads.push(await fs.readFile(project.designSource.referenceTemplate, 'utf8'));
    } catch (error) {
      warnings.push(`Could not read reference template: ${project.designSource.referenceTemplate}`);
    }
  }

  const colors = collectColors(payloads.join('\n'));
  const fonts = collectFonts(payloads.join('\n'));
  const hero = assets.find((asset) => asset.role === 'heroImage');
  const heroTheme = hero ? await extractHeroTheme(hero) : { accent: '', overlay: '', heroPalette: [], warnings: [] };
  warnings.push(...heroTheme.warnings);
  const theme = pickTheme(colors, fonts, project.brandColors, project.themeOverrides, heroTheme);

  return {
    ...theme,
    warnings,
    sourceUrl: project.designSource.url,
    fallbackSpec: project.designSource.fallbackSpec,
    palette: Object.entries(colors)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 10)
      .map(([color, count]) => ({ color, count })),
    fonts,
    heroPalette: heroTheme.heroPalette
  };
}

async function fetchDesignPayload(url) {
  const html = await fetchText(url);
  const cssBlocks = [];
  cssBlocks.push(...[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]));

  const stylesheetLinks = [...html.matchAll(/<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]+href=["']([^"']+)["']/gi)]
    .map((match) => match[1]);

  for (const href of stylesheetLinks.slice(0, 8)) {
    try {
      cssBlocks.push(await fetchText(new URL(href, url).toString()));
    } catch (error) {
      // Ignore stylesheet fetch failures.
    }
  }

  return { html, cssBlocks };
}

async function fetchText(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; AdCreativeStudioV2/0.1)'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function collectColors(text) {
  const counts = {};
  const hexMatches = text.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  const rgbMatches = text.match(/rgba?\([^\)]+\)/g) || [];

  for (const value of hexMatches) {
    const hex = normalizeHex(value);
    if (hex) {
      counts[hex] = (counts[hex] || 0) + 1;
    }
  }

  for (const value of rgbMatches) {
    const hex = rgbToHex(value);
    if (hex) {
      counts[hex] = (counts[hex] || 0) + 1;
    }
  }

  return counts;
}

function collectFonts(text) {
  const results = [];
  const matches = text.matchAll(/font-family\s*:\s*([^;{}]+)/gi);
  for (const match of matches) {
    const cleaned = match[1]
      .split(',')
      .map((entry) => entry.replace(/["']/g, '').trim())
      .filter(Boolean);

    for (const font of cleaned) {
      if (!results.includes(font)) {
        results.push(font);
      }
    }
  }
  return results.slice(0, 8);
}

function pickTheme(colorCounts, fonts, brandColors, themeOverrides, heroTheme) {
  const entries = Object.entries(colorCounts).map(([hex, count]) => ({
    hex,
    count,
    saturation: colorSaturation(hex),
    luminance: colorLuminance(hex)
  }));

  const backgroundChoice = pickResolvedValue([
    { source: 'themeOverrides.background', value: themeOverrides.background },
    { source: 'themeOverrides.surface', value: themeOverrides.surface },
    { source: 'brandColors.background', value: brandColors.background },
    { source: 'scrapedSite.background', value: pickLightColor(entries) },
    { source: 'fallback.background', value: '#f5f2eb' }
  ]);
  const textPrimaryChoice = pickResolvedValue([
    { source: 'themeOverrides.textPrimary', value: themeOverrides.textPrimary },
    { source: 'brandColors.textPrimary', value: brandColors.textPrimary },
    { source: 'scrapedSite.textPrimary', value: pickDarkColor(entries) },
    { source: 'fallback.textPrimary', value: '#111111' }
  ]);
  const accentChoice = pickResolvedValue([
    { source: 'themeOverrides.accent', value: themeOverrides.accent },
    { source: 'brandColors.accent', value: brandColors.accent },
    { source: 'heroImage.accent', value: heroTheme.accent },
    { source: 'scrapedSite.accent', value: pickAccentColor(entries) },
    { source: 'fallback.accent', value: '#215c45' }
  ]);
  const fontChoice = pickResolvedValue([
    { source: 'themeOverrides.fontFamily', value: themeOverrides.fontFamily },
    { source: 'brandColors.fontFamily', value: brandColors.fontFamily },
    { source: 'scrapedSite.fontFamily', value: fonts[0] },
    { source: 'fallback.fontFamily', value: 'Inter' }
  ]);

  const background = backgroundChoice.value;
  const textPrimary = textPrimaryChoice.value;
  const accent = accentChoice.value;
  const fontFamily = fontChoice.value;

  const surfaceChoice = pickResolvedValue([
    { source: 'themeOverrides.surface', value: themeOverrides.surface },
    { source: 'brandColors.surface', value: brandColors.surface },
    { source: 'derived.surfaceFromBackground', value: mixColors(background, '#ffffff', 0.35) }
  ]);
  const textMutedChoice = pickResolvedValue([
    { source: 'themeOverrides.textMuted', value: themeOverrides.textMuted },
    { source: 'brandColors.textMuted', value: brandColors.textMuted },
    { source: 'derived.textMutedFromTextPrimary', value: mixColors(textPrimary, background, 0.5) }
  ]);
  const borderChoice = pickResolvedValue([
    { source: 'themeOverrides.border', value: themeOverrides.border },
    { source: 'brandColors.border', value: brandColors.border },
    { source: 'derived.borderFromTextPrimary', value: mixColors(textPrimary, background, 0.82) }
  ]);
  const accentSoftChoice = pickResolvedValue([
    { source: 'themeOverrides.accentSoft', value: themeOverrides.accentSoft },
    { source: 'brandColors.accentSoft', value: brandColors.accentSoft },
    { source: 'derived.accentSoftFromAccent', value: mixColors(accent, '#ffffff', 0.82) }
  ]);
  const heroOverlayChoice = pickResolvedValue([
    { source: 'themeOverrides.heroOverlay', value: themeOverrides.heroOverlay },
    { source: 'brandColors.heroOverlay', value: brandColors.heroOverlay },
    { source: accentChoice.source === 'heroImage.accent' ? 'heroImage.overlay' : '', value: accentChoice.source === 'heroImage.accent' ? heroTheme.overlay : '' },
    { source: 'derived.heroOverlayFromAccent', value: buildHeroOverlay(accent) }
  ]);

  return {
    background,
    surface: surfaceChoice.value,
    textPrimary,
    textMuted: textMutedChoice.value,
    border: borderChoice.value,
    accent,
    accentSoft: accentSoftChoice.value,
    heroOverlay: heroOverlayChoice.value,
    fontFamily,
    accentSource: accentChoice.source,
    themeSources: {
      background: backgroundChoice.source,
      surface: surfaceChoice.source,
      textPrimary: textPrimaryChoice.source,
      textMuted: textMutedChoice.source,
      border: borderChoice.source,
      accent: accentChoice.source,
      accentSoft: accentSoftChoice.source,
      heroOverlay: heroOverlayChoice.source,
      fontFamily: fontChoice.source
    }
  };
}

function pickResolvedValue(candidates) {
  const selected = candidates.find((candidate) => candidate?.value);
  return {
    value: selected?.value || '',
    source: selected?.source || 'unknown'
  };
}

function pickLightColor(entries) {
  return entries.filter((entry) => entry.luminance > 0.7).sort((left, right) => right.count - left.count || right.luminance - left.luminance)[0]?.hex;
}

function pickDarkColor(entries) {
  return entries.filter((entry) => entry.luminance < 0.25).sort((left, right) => right.count - left.count || left.luminance - right.luminance)[0]?.hex;
}

function pickAccentColor(entries) {
  return entries.filter((entry) => entry.saturation > 0.18 && entry.luminance > 0.12 && entry.luminance < 0.72).sort((left, right) => (right.count * right.saturation) - (left.count * left.saturation))[0]?.hex;
}

function normalizeHex(value) {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length === 4) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  if (trimmed.length >= 7) {
    return trimmed.slice(0, 7);
  }
  return '';
}

function rgbToHex(value) {
  const matches = value.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 3) {
    return '';
  }

  const [red, green, blue] = matches.slice(0, 3).map((channel) => Math.max(0, Math.min(255, Number(channel))));
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex);
  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16)
  ];
}

function colorLuminance(hex) {
  const [red, green, blue] = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (0.2126 * red) + (0.7152 * green) + (0.0722 * blue);
}

function colorSaturation(hex) {
  const [red, green, blue] = hexToRgb(hex).map((channel) => channel / 255);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) {
    return 0;
  }
  const delta = max - min;
  return lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
}

function mixColors(leftHex, rightHex, amount) {
  const left = hexToRgb(leftHex);
  const right = hexToRgb(rightHex);
  const mixed = left.map((value, index) => Math.round(value + ((right[index] - value) * amount)));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function buildHeroOverlay(hex) {
  const overlayBase = mixColors(hex, '#08110d', 0.34);
  return `rgba(${hexToRgb(overlayBase).join(', ')}, 0.42)`;
}

async function extractHeroTheme(asset) {
  try {
    const { createCanvas, loadImage } = await loadCanvasTools();
    const image = await loadImage(asset.buffer);
    const sampleWidth = 64;
    const sampleHeight = Math.max(1, Math.round(sampleWidth * ((image.height || asset.height || 1) / (image.width || asset.width || 1))));
    const canvas = createCanvas(sampleWidth, sampleHeight);
    const context = canvas.getContext('2d');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, sampleWidth, sampleHeight);

    const imageData = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
    const counts = {};

    for (let index = 0; index < imageData.length; index += 4) {
      const alpha = imageData[index + 3];
      if (alpha < 180) {
        continue;
      }

      const red = quantizeChannel(imageData[index]);
      const green = quantizeChannel(imageData[index + 1]);
      const blue = quantizeChannel(imageData[index + 2]);
      const hex = `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
      const saturation = colorSaturation(hex);
      const luminance = colorLuminance(hex);

      if (luminance > 0.96 || luminance < 0.05) {
        continue;
      }
      if (saturation < 0.04 && (luminance > 0.86 || luminance < 0.16)) {
        continue;
      }

      counts[hex] = (counts[hex] || 0) + 1;
    }

    const entries = Object.entries(counts)
      .map(([hex, count]) => ({
        hex,
        count,
        saturation: colorSaturation(hex),
        luminance: colorLuminance(hex)
      }))
      .sort((left, right) => right.count - left.count);

    const accent = pickHeroAccentColor(entries) || '';
    return {
      accent,
      overlay: accent ? buildHeroOverlay(accent) : '',
      heroPalette: entries.slice(0, 8).map(({ hex, count }) => ({ color: hex, count })),
      warnings: []
    };
  } catch (error) {
    return {
      accent: '',
      overlay: '',
      heroPalette: [],
      warnings: [`Could not sample hero image colors from ${asset.sourcePath}. Falling back to scraped/template colors for the accent.`]
    };
  }
}

async function loadCanvasTools() {
  try {
    const module = await import('@napi-rs/canvas');
    const canvas = module.default || module;
    return {
      createCanvas: canvas.createCanvas || module.createCanvas,
      loadImage: canvas.loadImage || module.loadImage
    };
  } catch (error) {
    throw new Error('Missing dependency: @napi-rs/canvas. Run `npm install` inside ad-creative-studio/tool.');
  }
}

function quantizeChannel(value) {
  return Math.max(0, Math.min(255, Math.round(value / 24) * 24));
}

function pickHeroAccentColor(entries) {
  return entries
    .filter((entry) => entry.saturation > 0.16 && entry.luminance > 0.14 && entry.luminance < 0.74)
    .sort((left, right) => heroAccentScore(right) - heroAccentScore(left))[0]?.hex;
}

function heroAccentScore(entry) {
  const midToneBias = 1 - Math.abs(entry.luminance - 0.45);
  return entry.count * (0.7 + entry.saturation) * (0.55 + midToneBias);
}
async function extractCaseStudy(project) {
  const warnings = [];
  const pdfs = [];
  const rawTexts = [];

  for (const pdfPath of project.caseStudy.pdfs) {
    try {
      rawTexts.push(await extractPdfText(pdfPath));
      pdfs.push(pdfPath);
    } catch (error) {
      warnings.push(`Could not extract text from ${pdfPath}.`);
    }
  }

  const combinedText = rawTexts.join('\n\n');
  const lines = normalizeLines(combinedText);
  const annotatedLines = annotateLines(lines);
  const overrides = project.caseStudy.overrides || {};

  const metrics = normalizeMetrics(overrides.metrics?.length ? overrides.metrics : pickMetrics(lines, project.clientName));
  if (!metrics.length) {
    warnings.push('No metrics were extracted from the PDF content. Add caseStudy.overrides.metrics in the project config when needed.');
  }

  const extractedHeadline = pickHeadline(annotatedLines, project.clientName);
  const extractedSummary = pickSummary(annotatedLines, extractedHeadline.text, project.clientName);
  const headline = cleanSentence(overrides.headline || (extractedHeadline.score >= 8 ? extractedHeadline.text : `${project.clientName} case study results`));
  const summary = cleanSentence(overrides.summary || (extractedSummary.score >= 6 ? extractedSummary.text : `Performance marketing case study for ${project.clientName}.`));
  const challenge = cleanSentence(overrides.challenge || pickChallenge(annotatedLines) || '');
  const quote = cleanSentence(overrides.quote || pickQuote(lines) || '');
  const badge = cleanSentence(overrides.badge || 'Case Study');
  const cta = cleanSentence(overrides.cta || 'Get A Free Audit');

  if (!overrides.headline && extractedHeadline.score < 8) {
    warnings.push('Headline extraction confidence was low. Falling back to a safer generic headline. Add caseStudy.overrides.headline to lock the copy when needed.');
  }
  if (!overrides.summary && extractedSummary.score < 6) {
    warnings.push('Summary extraction confidence was low. Falling back to a safer generic summary. Add caseStudy.overrides.summary to lock the copy when needed.');
  }

  return {
    headline,
    summary,
    challenge,
    quote,
    badge,
    cta,
    metrics: metrics.slice(0, 3),
    pdfs,
    rawTextPreview: combinedText.slice(0, 4000),
    warnings
  };
}

async function extractPdfText(pdfPath) {
  const { getDocument } = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(pdfPath));
  const document = await getDocument({
    data,
    disableWorker: true,
    useSystemFonts: true,
    verbosity: 0
  }).promise;

  const pages = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const textContent = await page.getTextContent();
    pages.push(flattenPdfItems(textContent.items));
  }

  return pages.join('\n\n');
}

async function loadPdfJs() {
  try {
    return await import('pdfjs-dist/legacy/build/pdf.mjs');
  } catch (error) {
    throw new Error('Missing dependency: pdfjs-dist. Run `npm install` inside ad-creative-studio/tool first.');
  }
}

function flattenPdfItems(items) {
  const lines = [];
  let currentParts = [];
  let lastY = null;

  for (const item of items) {
    const text = String(item.str || '').replace(/\s+/g, ' ').trim();
    if (!text) {
      continue;
    }

    const y = Math.round((item.transform?.[5] || 0) * 10) / 10;
    if (lastY !== null && Math.abs(y - lastY) > 3.5) {
      pushLine(lines, currentParts);
      currentParts = [];
    }

    currentParts.push(text);
    lastY = y;

    if (item.hasEOL) {
      pushLine(lines, currentParts);
      currentParts = [];
      lastY = null;
    }
  }

  pushLine(lines, currentParts);
  return lines.join('\n');
}

function pushLine(lines, parts) {
  const line = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (line) {
    lines.push(line);
  }
}

function normalizeLines(text) {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function annotateLines(lines) {
  const annotated = [];
  let currentSection = 'intro';

  for (const line of lines) {
    const section = detectSectionLabel(line);
    if (section) {
      currentSection = section;
      continue;
    }

    annotated.push({ line, section: currentSection });
  }

  return annotated;
}

function detectSectionLabel(line) {
  const normalized = line.toLowerCase().replace(/[:.]/g, '').trim();
  if (/^(the )?challenge$/.test(normalized)) return 'challenge';
  if (/^(the )?approach$/.test(normalized)) return 'approach';
  if (/^(the )?results$/.test(normalized)) return 'results';
  if (/^(testimonial|quote)$/.test(normalized)) return 'quote';
  return '';
}

function collectSectionParagraphs(annotatedLines) {
  const sections = {
    intro: [],
    challenge: [],
    approach: [],
    results: [],
    quote: []
  };

  for (const entry of annotatedLines) {
    if (!sections[entry.section] || looksLikeMetricLine(entry.line)) {
      continue;
    }
    sections[entry.section].push(entry.line);
  }

  return Object.fromEntries(
    Object.entries(sections).map(([section, lines]) => [section, joinNarrativeLines(lines)])
  );
}

function joinNarrativeLines(lines) {
  return lines
    .join(' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentence(text) {
  const cleaned = cleanSentence(text);
  if (!cleaned) {
    return '';
  }

  const match = cleaned.match(/.+?[.!?](?=\s|$)/);
  if (match) {
    return match[0].trim();
  }
  return cleaned;
}

function looksLikeMetricLine(line) {
  return /^[+\-$]?\d/.test(line)
    || (line.length <= 32 && /(revenue|roas|cpa|cac|aov|ctr|cpc|increase|decrease|growth|customer)/i.test(line));
}

function buildIntroHeadline(annotatedLines, clientName) {
  const introLines = annotatedLines
    .filter((entry) => entry.section === 'intro')
    .map((entry) => entry.line)
    .filter((line) => !looksLikeMetricLine(line))
    .slice(0, 6);

  if (!introLines.length) {
    return '';
  }

  const titleLines = [];
  for (const line of introLines) {
    titleLines.push(line);
    if (/[.!?]$/.test(line) || titleLines.length === 2) {
      break;
    }
  }

  const combined = joinNarrativeLines(titleLines);
  if (combined && isHeadlineCandidate(combined) && (combined.toLowerCase().includes(clientName.toLowerCase()) || /(success story|case study|google ads|meta|growth|revenue|roas|cpa|results)/i.test(combined))) {
    return combined;
  }

  return '';
}

function pickHeadline(annotatedLines, clientName) {
  const client = clientName.toLowerCase();
  const introHeadline = buildIntroHeadline(annotatedLines, clientName);
  if (introHeadline) {
    return {
      text: introHeadline,
      score: scoreHeadline(introHeadline, client, 'intro') + 2
    };
  }

  const paragraphs = collectSectionParagraphs(annotatedLines);
  const fallbackCandidates = [
    { text: firstSentence(paragraphs.results), section: 'results' },
    { text: firstSentence(paragraphs.intro), section: 'intro' }
  ]
    .filter((entry) => entry.text && isHeadlineCandidate(entry.text))
    .map((entry) => ({ text: entry.text, score: scoreHeadline(entry.text, client, entry.section) }))
    .sort((left, right) => right.score - left.score);

  return fallbackCandidates[0] || { text: '', score: 0 };
}

function isHeadlineCandidate(line) {
  return line.length >= 28
    && line.length <= 130
    && !looksLikeUrl(line)
    && !line.toLowerCase().startsWith('voltage media')
    && startsLikeSentence(line)
    && !startsLikeFragment(line)
    && !endsWithTrailingFragment(line);
}

function scoreHeadline(line, clientName, section) {
  const lower = line.toLowerCase();
  let score = 0;
  if (lower.includes(clientName)) score += 5;
  if (/(increase|growth|revenue|roas|cpa|acquisition|results|drove|scaled|case study|success story|success)/i.test(line)) score += 4;
  if (/[0-9]+%/.test(line)) score += 2;
  if (line.length >= 45 && line.length <= 95) score += 2;
  if (section === 'intro') score += 4;
  if (section === 'challenge') score -= 4;
  if (line === line.toUpperCase()) score -= 2;
  return score;
}

function pickSummary(annotatedLines, headline, clientName) {
  const client = clientName.toLowerCase();
  const paragraphs = collectSectionParagraphs(annotatedLines);
  const approachSentence = firstSentence(paragraphs.approach);
  const resultsSentence = firstSentence(paragraphs.results);
  const introSentence = firstSentence(paragraphs.intro);
  const combinedApproachAndResults = [approachSentence, resultsSentence].filter(Boolean).join(' ');

  if (combinedApproachAndResults && combinedApproachAndResults.length <= 240 && isSummaryCandidate(combinedApproachAndResults)) {
    return {
      text: combinedApproachAndResults,
      score: Math.max(scoreSummary(approachSentence, client, 'approach'), scoreSummary(resultsSentence, client, 'results')) + 1
    };
  }

  const candidates = [
    { text: resultsSentence, section: 'results' },
    { text: approachSentence, section: 'approach' },
    { text: introSentence, section: 'intro' }
  ]
    .filter((entry) => entry.text && entry.text !== headline)
    .filter((entry) => isSummaryCandidate(entry.text))
    .map((entry) => ({ text: entry.text, score: scoreSummary(entry.text, client, entry.section), section: entry.section }))
    .sort((left, right) => right.score - left.score);

  if (!candidates.length) {
    return { text: '', score: 0 };
  }

  return {
    text: candidates[0].text.slice(0, 260),
    score: candidates[0].score
  };
}

function isSummaryCandidate(line) {
  return line.length >= 35
    && line.length <= 240
    && !looksLikeUrl(line)
    && !/^[+\-$0-9]/.test(line)
    && !/(case study|copyright|voltage media inc|www\.)/i.test(line)
    && startsLikeSentence(line)
    && !startsLikeFragment(line)
    && !endsWithTrailingFragment(line);
}

function scoreSummary(line, clientName, section) {
  const lower = line.toLowerCase();
  let score = 0;
  if (lower.includes(clientName)) score += 3;
  if (/(google|meta|search|strategy|campaign|revenue|customer|audience|optimization|segmentation)/i.test(line)) score += 3;
  if (line.length >= 70 && line.length <= 180) score += 2;
  if (section === 'approach' || section === 'results') score += 4;
  if (section === 'challenge') score -= 2;
  return score;
}

function pickChallenge(annotatedLines) {
  const paragraphs = collectSectionParagraphs(annotatedLines);
  const direct = firstSentence(paragraphs.challenge);
  if (direct) {
    return direct;
  }
  return annotatedLines.map((entry) => entry.line).find((line) => /(competitive|stagnat|rising acquisition|declining|needed to|struggled)/i.test(line)) || '';
}

function pickQuote(lines) {
  const quoted = lines.find((line) => /".+"/.test(line));
  return quoted ? quoted.replace(/\s+-\s+/g, ' - ') : '';
}

function findAfterLabel(lines, label) {
  const index = lines.findIndex((line) => line.toLowerCase() === label.toLowerCase() || line.toLowerCase().startsWith(`${label.toLowerCase()}:`));
  if (index === -1) {
    return '';
  }

  const current = lines[index].split(':')[1]?.trim();
  return current || lines[index + 1] || '';
}

function pickMetrics(lines, clientName) {
  const client = clientName.toLowerCase();
  const candidates = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const values = [...line.matchAll(/([+-]?\d+(?:\.\d+)?%|[+-]?\$\d[\d,.]*[mk]?|[+-]?\d+(?:\.\d+)?x)/gi)].map((match) => match[1]);
    if (!values.length) {
      continue;
    }

    for (const value of values) {
      const label = buildMetricLabel(line, lines[index + 1], value);
      if (!label) {
        continue;
      }

      candidates.push({
        value: formatMetricValue(value),
        label,
        score: scoreMetric(label, client),
        order: index
      });
    }
  }

  const unique = [];
  const seen = new Set();
  for (const candidate of candidates.sort((left, right) => right.score - left.score || left.order - right.order)) {
    const key = `${candidate.value}|${candidate.label.toLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(candidate);
  }

  return unique.slice(0, 3);
}

function buildMetricLabel(line, nextLine, value) {
  let label = line.replace(value, ' ').replace(/[|•]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!label || label.length < 5 || /^[+\-$0-9\s]+$/.test(label)) {
    label = nextLine || '';
  }

  label = label
    .replace(/^(the|and)\s+/i, '')
    .replace(/\s*[:|-]\s*$/g, '')
    .replace(/voltage media/gi, '')
    .replace(/case study/gi, '')
    .replace(/google premier partner awards?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (looksLikeUrl(label) || label.length < 4 || label.length > 48) {
    return '';
  }

  return titleCaseMetric(label);
}

function scoreMetric(label, clientName) {
  const lower = label.toLowerCase();
  let score = 0;
  if (/(revenue|roas|return|customer|acquisition|cpa|cac|aov|growth|conversion|lead)/i.test(label)) score += 4;
  if (lower.includes(clientName)) score -= 2;
  if (label.length <= 26) score += 2;
  return score;
}

function normalizeMetrics(metrics) {
  return metrics.map((metric) => ({
    value: formatMetricValue(metric.value),
    label: titleCaseMetric(metric.label),
    score: metric.score || 0,
    order: metric.order || 0
  }));
}

function formatMetricValue(value) {
  const trimmed = String(value).trim();
  if (/^[+-]?\d/.test(trimmed) && !trimmed.startsWith('+') && !trimmed.startsWith('-') && !trimmed.startsWith('$')) {
    return `+${trimmed}`;
  }
  return trimmed;
}

function titleCaseMetric(label) {
  return String(label)
    .trim()
    .split(/\s+/)
    .map((word) => (/^(ROAS|CPA|AOV|YOY|CTR|CPC|CAC)$/i.test(word) ? word.toUpperCase() : capitalize(word)))
    .join(' ');
}

function cleanSentence(text) {
  return String(text || '')
    .replace(/â€™/g, '\'')
    .replace(/â€œ|â€/g, '"')
    .replace(/[“”]/g, '"')
    .replace(/[’]/g, '\'')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalize(word) {
  return word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : '';
}

function looksLikeUrl(text) {
  return /https?:\/\/|www\./i.test(text);
}

function startsLikeSentence(text) {
  return /^[A-Z0-9"'(]/.test(text.trim());
}

function startsLikeFragment(text) {
  return /^(And|But|Or|Of course|Based on|Including|Within|While|Because|Their|The client|Client sales)\b/.test(text.trim());
}

function endsWithTrailingFragment(text) {
  return /\b(and|or|the|a|an|to|for|with|while|within|including|based|because|by|in|on|from|that|this|their|our|your)\s*$/i.test(text.trim());
}
function renderPreviewPage({ project, design, assets, caseStudy, warnings }) {
  const hero = findAsset(assets, 'heroImage');
  const creativeOptions = project.creativeOptions || normalizeCreativeOptions({});
  const clientLogo = resolveClientLogoAsset(assets, creativeOptions.clientLogoVariant);
  const voltageLogo = findAsset(assets, 'voltageLogo');
  const metrics = caseStudy.metrics.length ? caseStudy.metrics : [
    { value: '+0%', label: 'Primary Result' },
    { value: '+0%', label: 'Efficiency Gain' }
  ];
  const isBoldProof = creativeOptions.layoutMode === 'bold';

  const squareScale = 0.44;
  const verticalScale = 0.27;
  const squareHeadlineSize = responsiveHeadlineSize(caseStudy.headline, 'square') + (isBoldProof ? 4 : 0);
  const verticalHeadlineSize = responsiveHeadlineSize(caseStudy.headline, 'vertical') + (isBoldProof ? 6 : 0);
  const squareMetrics = renderSquareMetrics(metrics);
  const verticalMetrics = renderVerticalMetrics(metrics);
  const squareSupportLine = compactCopy(caseStudy.summary || caseStudy.challenge, isBoldProof ? 110 : 160);
  const verticalSupportLine = compactCopy(caseStudy.summary || caseStudy.challenge, isBoldProof ? 125 : 180);
  const warningItems = warnings.length ? warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('') : '<li>No blocking warnings.</li>';
  const pdfItems = caseStudy.pdfs.map((pdfPath) => `<li>${escapeHtml(pdfPath)}</li>`).join('') || '<li>No PDFs attached.</li>';
  const heroPalette = design.heroPalette?.length
    ? `<div class="palette-row">${design.heroPalette.map((entry) => `<div class="swatch" style="background:${entry.color}" title="${escapeAttribute(`${entry.color} (${entry.count})`)}"></div>`).join('')}</div>`
    : '<p class="meta-note">Hero palette sampling unavailable.</p>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(project.clientName)} - Voltage Ad Preview</title>
<style>
  :root {
    --page-bg: ${design.background};
    --panel-bg: #ffffff;
    --surface: ${design.surface};
    --text-primary: ${design.textPrimary};
    --text-muted: ${design.textMuted};
    --border: ${design.border};
    --accent: ${design.accent};
    --accent-soft: ${design.accentSoft};
    --hero-overlay: ${design.heroOverlay};
    --shadow: 0 22px 60px rgba(15, 23, 18, 0.12);
    --radius-xl: 28px;
    --radius-lg: 18px;
    --radius-md: 12px;
    --radius-pill: 999px;
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    min-height: 100vh;
    padding: 28px;
    background: linear-gradient(180deg, ${design.background} 0%, #ffffff 100%);
    color: var(--text-primary);
    font-family: ${escapeHtml(design.fontFamily)}, "Segoe UI", Arial, sans-serif;
  }

  .page-shell {
    max-width: 1480px;
    margin: 0 auto;
    display: grid;
    gap: 24px;
  }

  .page-header {
    padding: 28px 32px;
    border-radius: var(--radius-xl);
    background: rgba(255, 255, 255, 0.82);
    backdrop-filter: blur(18px);
    box-shadow: var(--shadow);
    border: 1px solid rgba(255, 255, 255, 0.74);
  }

  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 14px;
    background: var(--accent-soft);
    color: var(--accent);
    border-radius: var(--radius-pill);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  h1 {
    margin: 18px 0 10px;
    font-size: clamp(30px, 3vw, 52px);
    line-height: 1.02;
    letter-spacing: -0.04em;
  }

  .subhead {
    max-width: 780px;
    font-size: 18px;
    line-height: 1.55;
    color: var(--text-muted);
  }

  .preview-grid {
    display: grid;
    gap: 24px;
    grid-template-columns: minmax(0, 1fr) minmax(0, 420px);
    align-items: start;
  }

  .preview-panel,
  .meta-panel {
    padding: 24px;
    border-radius: var(--radius-xl);
    background: rgba(255, 255, 255, 0.9);
    box-shadow: var(--shadow);
    border: 1px solid rgba(17, 17, 17, 0.06);
  }

  .preview-panel {
    display: grid;
    gap: 24px;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  }

  .preview-card {
    display: grid;
    gap: 14px;
  }

  .preview-card header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }

  .preview-card h2 {
    margin: 0;
    font-size: 18px;
  }

  .preview-card p {
    margin: 0;
    color: var(--text-muted);
    font-size: 14px;
  }

  .download-button {
    border: 0;
    padding: 14px 18px;
    border-radius: 14px;
    background: var(--accent);
    color: #ffffff;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    transition: transform 120ms ease, opacity 120ms ease;
  }

  .download-button:hover { transform: translateY(-1px); }
  .download-button:disabled { opacity: 0.55; cursor: wait; transform: none; }

  .scale-shell {
    overflow: hidden;
    border-radius: 22px;
    background: #dde3db;
    box-shadow: inset 0 0 0 1px rgba(17, 17, 17, 0.06);
  }

  .square-shell { width: ${1080 * squareScale}px; height: ${1080 * squareScale}px; }
  .vertical-shell { width: ${1080 * verticalScale}px; height: ${1920 * verticalScale}px; }

  .scaled {
    transform-origin: top left;
    transform: scale(var(--scale));
  }

  .square-shell .scaled { --scale: ${squareScale}; }
  .vertical-shell .scaled { --scale: ${verticalScale}; }

  .ad-frame {
    width: 1080px;
    overflow: hidden;
    background: var(--surface);
    color: var(--text-primary);
  }

  .ad-square {
    height: 1080px;
    display: grid;
    grid-template-rows: 420px 1fr;
  }

  .ad-vertical {
    height: 1920px;
    display: grid;
    grid-template-rows: 720px 1fr;
  }

  .hero {
    position: relative;
    overflow: hidden;
    background: #c6d0c8;
  }

  .hero img.hero-image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center center;
  }

  .square .hero img.hero-image { object-position: ${escapeHtml(creativeOptions.squareHeroPosition)}; }
  .vertical .hero img.hero-image { object-position: ${escapeHtml(creativeOptions.verticalHeroPosition)}; }

  .hero::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background:
      radial-gradient(circle at 12% 14%, rgba(8, 10, 16, 0.52) 0%, rgba(8, 10, 16, 0.22) 22%, transparent 42%),
      radial-gradient(circle at 88% 86%, rgba(8, 10, 16, 0.46) 0%, rgba(8, 10, 16, 0.16) 18%, transparent 38%);
  }

  .hero::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(180deg, rgba(10, 18, 14, 0.12) 0%, var(--hero-overlay) 100%);
  }

  .hero-top,
  .hero-bottom {
    position: absolute;
    left: 0;
    right: 0;
    z-index: 2;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 34px 36px;
  }

  .hero-bottom {
    top: auto;
    bottom: 0;
    align-items: end;
  }

  .client-logo,
  .voltage-logo {
    display: block;
    object-fit: contain;
  }

  .square .client-logo { max-width: 420px; max-height: 110px; }
  .square .voltage-logo { max-width: 310px; max-height: 82px; }
  .vertical .client-logo { max-width: 360px; max-height: 96px; }
  .vertical .voltage-logo { max-width: 290px; max-height: 74px; }

  .badge {
    display: inline-flex;
    align-items: center;
    padding: 14px 22px;
    border-radius: var(--radius-pill);
    background: rgba(255, 255, 255, 0.88);
    color: var(--accent);
    font-size: 28px;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .square-content {
    display: grid;
    grid-template-rows: auto minmax(186px, 1fr) auto auto;
    gap: 22px;
    padding: 40px 44px 34px;
    background: var(--surface);
  }

  .vertical-content {
    display: grid;
    grid-template-rows: auto auto auto 1fr auto;
    gap: 34px;
    padding: 54px 52px 280px;
    background: var(--surface);
  }

  .headline {
    margin: 0;
    letter-spacing: -0.04em;
    line-height: 0.98;
  }

  .square-headline { font-size: ${squareHeadlineSize}px; }
  .vertical-headline { font-size: ${verticalHeadlineSize}px; }

  .summary {
    margin: 0;
    color: var(--text-muted);
    line-height: 1.45;
  }

  .square-summary {
    font-size: 17px;
    max-width: 640px;
    line-height: 1.52;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .vertical-summary { font-size: 30px; }

  .support-line {
    margin: 0;
    max-width: 620px;
    color: var(--text-muted);
    font-size: 20px;
    line-height: 1.4;
    font-weight: 600;
  }

  .metric-grid { display: grid; }
  .square-metrics {
    grid-template-columns: repeat(${metrics.length}, minmax(0, 1fr));
    gap: 0;
    min-height: 186px;
    align-items: stretch;
  }
  .vertical-metrics { gap: 0; }

  .metric-card { padding: 8px 0; }
  .square-metrics .metric-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 186px;
  }
  .square-metrics .metric-card + .metric-card { border-left: 3px solid var(--border); padding-left: 28px; margin-left: 28px; }

  .vertical-metrics .metric-card {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 20px;
    align-items: baseline;
    padding: 18px 0;
    border-top: 3px solid var(--border);
  }

  .metric-value {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent);
    font-weight: 800;
    letter-spacing: -0.04em;
    line-height: 0.95;
  }

  .square-metrics .metric-value { font-size: 88px; }
  .vertical-metrics .metric-value { font-size: 80px; }

  .metric-label {
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-weight: 700;
    line-height: 1.35;
  }

  .square-metrics .metric-label { font-size: 20px; margin-top: 10px; }
  .vertical-metrics .metric-label { font-size: 36px; font-weight: 800; }

  .metric-card .arrow-up { display: none; }
  .arrow-up { width: 18px; height: 18px; flex: 0 0 auto; }
  .arrow-down { transform: rotate(180deg); }

  .footer-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
  }

  .cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 22px 34px;
    border-radius: 18px;
    background: var(--accent);
    color: #ffffff;
    font-size: 20px;
    font-weight: 800;
    text-decoration: none;
    letter-spacing: -0.02em;
  }

  .vertical-cta {
    width: 100%;
    padding: 28px 38px;
    font-size: 28px;
  }
  .challenge-box {
    border-radius: 22px;
    background: #ffffff;
    border: 1px solid rgba(17, 17, 17, 0.06);
    padding: 28px 30px;
    display: grid;
    gap: 12px;
  }

  .challenge-label {
    font-size: 18px;
    font-weight: 800;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent);
  }

  .challenge-text {
    margin: 0;
    font-size: 24px;
    line-height: 1.48;
    color: var(--text-muted);
  }

  .quote-box {
    font-size: 17px;
    line-height: 1.55;
    color: var(--text-muted);
    max-width: 520px;
  }

  .quote-box strong {
    display: block;
    margin-top: 8px;
    color: var(--text-primary);
  }

  .ad-frame.bold-proof .square-content {
    grid-template-rows: auto minmax(224px, 1fr) auto;
    gap: 26px;
    padding-bottom: 40px;
  }

  .ad-frame.bold-proof .vertical-content {
    grid-template-rows: auto auto 1fr auto;
    gap: 28px;
  }

  .ad-frame.bold-proof .square-metrics { min-height: 224px; }
  .ad-frame.bold-proof .square-metrics .metric-card { min-height: 224px; }
  .ad-frame.bold-proof .square-metrics .metric-value { font-size: 100px; }
  .ad-frame.bold-proof .vertical-metrics .metric-value { font-size: 92px; }
  .ad-frame.bold-proof .square-metrics .metric-label { font-size: 22px; }
  .ad-frame.bold-proof .vertical-metrics .metric-label { font-size: 38px; font-weight: 800; }
  .ad-frame.bold-proof .vertical-summary {
    font-size: 34px;
    line-height: 1.3;
    color: var(--text-primary);
  }
  .ad-frame.bold-proof .support-line {
    font-size: 18px;
    line-height: 1.45;
  }
  .ad-frame.bold-proof .footer-row { align-items: end; }
  .ad-frame.bold-proof .quote-box,
  .ad-frame.bold-proof .challenge-box { display: none; }

  .meta-panel { display: grid; gap: 18px; }
  .meta-chip-row { display: flex; flex-wrap: wrap; gap: 10px; }
  .meta-chip { padding: 10px 12px; border-radius: 12px; background: var(--accent-soft); color: var(--accent); font-size: 13px; font-weight: 700; }
  .meta-list { margin: 0; padding-left: 18px; display: grid; gap: 8px; color: var(--text-muted); }
  .palette-row { display: flex; flex-wrap: wrap; gap: 10px; }
  .swatch { width: 42px; height: 42px; border-radius: 12px; border: 1px solid rgba(17, 17, 17, 0.08); }
  .meta-note { margin: 0; font-size: 14px; color: var(--text-muted); }
  code { word-break: break-word; color: var(--text-primary); background: rgba(17, 17, 17, 0.04); padding: 2px 6px; border-radius: 8px; }

  @media (max-width: 1120px) {
    .preview-grid { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
  <div class="page-shell">
    <section class="page-header">
      <span class="eyebrow">Voltage Ad Creative Studio</span>
      <h1>${escapeHtml(project.clientName)} case study ads, built from scraped style cues and PDF copy.</h1>
      <p class="subhead">This rebuild turns the old prompt pack into one real artifact: a self-contained HTML page with square and vertical ad creatives, embedded assets, PDF-fed copy, and PNG-only export buttons.</p>
    </section>

    <section class="preview-grid">
      <div class="preview-panel">
        <article class="preview-card">
          <header>
            <div>
              <h2>Square Ad</h2>
              <p>1080 x 1080 feed creative</p>
            </div>
            <button class="download-button" data-export="ad-square" onclick="exportAd('ad-square', '${escapeAttribute(`${project.projectName}-square-1080x1080.png`)}', 1080, 1080, this)">Download PNG</button>
          </header>
          <div class="scale-shell square-shell">
            <div class="scaled">
              <section class="ad-frame ad-square square${isBoldProof ? ' bold-proof' : ''}" id="ad-square">
                <div class="hero">
                  <img class="hero-image" src="${hero.dataUri}" alt="${escapeAttribute(project.clientName)} hero image">
                  <div class="hero-top">
                    <img class="client-logo" src="${clientLogo.dataUri}" alt="${escapeAttribute(project.clientName)} logo">
                  </div>
                  <div class="hero-bottom">
                    <span class="badge">${escapeHtml(caseStudy.badge)}</span>
                    <img class="voltage-logo" src="${voltageLogo.dataUri}" alt="Voltage logo">
                  </div>
                </div>
                <div class="square-content">
                  <h2 class="headline square-headline">${escapeHtml(caseStudy.headline)}</h2>
                  <div class="metric-grid square-metrics">${squareMetrics}</div>
                  ${isBoldProof
                    ? `<div class="footer-row">
                    <p class="support-line">${escapeHtml(squareSupportLine)}</p>
                    <span class="cta">${escapeHtml(caseStudy.cta)} <svg class="arrow-up" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12h14m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                  </div>`
                    : `<p class="summary square-summary">${escapeHtml(caseStudy.summary)}</p>
                  <div class="footer-row">
                    <div class="quote-box">${caseStudy.quote ? `${escapeHtml(caseStudy.quote)}<strong>Voltage Search Media</strong>` : `${escapeHtml(caseStudy.challenge || 'Performance-led creative built from case study results and ready for Meta uploads.')}`}</div>
                    <span class="cta">${escapeHtml(caseStudy.cta)} <svg class="arrow-up" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12h14m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                  </div>`}
                </div>
              </section>
            </div>
          </div>
        </article>

        <article class="preview-card">
          <header>
            <div>
              <h2>Vertical Ad</h2>
              <p>1080 x 1920 story and reel creative</p>
            </div>
            <button class="download-button" data-export="ad-vertical" onclick="exportAd('ad-vertical', '${escapeAttribute(`${project.projectName}-vertical-1080x1920.png`)}', 1080, 1920, this)">Download PNG</button>
          </header>
          <div class="scale-shell vertical-shell">
            <div class="scaled">
              <section class="ad-frame ad-vertical vertical${isBoldProof ? ' bold-proof' : ''}" id="ad-vertical">
                <div class="hero">
                  <img class="hero-image" src="${hero.dataUri}" alt="${escapeAttribute(project.clientName)} hero image">
                  <div class="hero-top">
                    <img class="client-logo" src="${clientLogo.dataUri}" alt="${escapeAttribute(project.clientName)} logo">
                    <span class="badge">${escapeHtml(caseStudy.badge)}</span>
                  </div>
                  <div class="hero-bottom">
                    <div></div>
                    <img class="voltage-logo" src="${voltageLogo.dataUri}" alt="Voltage logo">
                  </div>
                </div>
                <div class="vertical-content">
                  <h2 class="headline vertical-headline">${escapeHtml(caseStudy.headline)}</h2>
                  <p class="summary vertical-summary">${escapeHtml(isBoldProof ? verticalSupportLine : caseStudy.summary)}</p>
                  ${isBoldProof ? '' : `<div class="challenge-box">
                    <span class="challenge-label">The Opportunity</span>
                    <p class="challenge-text">${escapeHtml(caseStudy.challenge || 'Use the client case study PDF as the copy source, then translate the strongest proof points into an ad-ready narrative.')}</p>
                  </div>`}
                  <div class="metric-grid vertical-metrics">${verticalMetrics}</div>
                  <span class="cta vertical-cta">${escapeHtml(caseStudy.cta)} <svg class="arrow-up" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12h14m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                </div>
              </section>
            </div>
          </div>
        </article>
      </div>

      <aside class="meta-panel">
        <div>
          <h3>Build Inputs</h3>
          <div class="meta-chip-row">
            <span class="meta-chip">PNG export only</span>
            <span class="meta-chip">Self-contained assets</span>
            <span class="meta-chip">PDF-driven copy</span>
          </div>
        </div>

        <div>
          <h4>Design source</h4>
          <ul class="meta-list">
            <li><strong>URL:</strong> <code>${escapeHtml(project.designSource.url || 'not provided')}</code></li>
            <li><strong>Fallback spec:</strong> <code>${escapeHtml(project.designSource.fallbackSpec || 'none')}</code></li>
            <li><strong>Reference template:</strong> <code>${escapeHtml(project.designSource.referenceTemplate || 'none')}</code></li>
          </ul>
        </div>

        <div>
          <h4>Theme</h4>
          <div class="palette-row">
            <div class="swatch" style="background:${design.background}" title="background"></div>
            <div class="swatch" style="background:${design.surface}" title="surface"></div>
            <div class="swatch" style="background:${design.accent}" title="accent"></div>
            <div class="swatch" style="background:${design.textPrimary}" title="text"></div>
          </div>
          <ul class="meta-list">
            <li><strong>Primary font:</strong> ${escapeHtml(design.fontFamily)}</li>
            <li><strong>Accent:</strong> <code>${escapeHtml(design.accent)}</code></li>
            <li><strong>Accent source:</strong> <code>${escapeHtml(design.accentSource)}</code></li>
            <li><strong>Surface:</strong> <code>${escapeHtml(design.surface)}</code></li>
          </ul>
        </div>

        <div>
          <h4>Hero Palette</h4>
          ${heroPalette}
        </div>

        <div>
          <h4>PDF sources</h4>
          <ul class="meta-list">${pdfItems}</ul>
        </div>

        <div>
          <h4>Warnings</h4>
          <ul class="meta-list">${warningItems}</ul>
        </div>
      </aside>
    </section>
  </div>

<script>${HTML2CANVAS_BUNDLE}</script>
<script>
async function exportAd(elementId, filename, width, height, button) {
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Rendering PNG...';
  let exportHost = null;

  try {
    if (!window.html2canvas) {
      throw new Error('PNG export engine is unavailable.');
    }

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const element = document.getElementById(elementId);
    if (!element) {
      throw new Error('The selected ad could not be found.');
    }

    const exportBackground = getComputedStyle(element).backgroundColor || '#ffffff';
    exportHost = document.createElement('div');
    exportHost.style.cssText = [
      'position:fixed',
      'left:-20000px',
      'top:0',
      'width:' + width + 'px',
      'height:' + height + 'px',
      'overflow:hidden',
      'pointer-events:none',
      'background:' + exportBackground
    ].join(';');

    const exportNode = element.cloneNode(true);
    exportNode.id = elementId + '-export-clone';
    exportNode.style.width = width + 'px';
    exportNode.style.height = height + 'px';
    exportNode.style.margin = '0';
    exportNode.style.transform = 'none';
    exportNode.style.maxWidth = 'none';
    exportNode.style.maxHeight = 'none';
    exportHost.appendChild(exportNode);
    document.body.appendChild(exportHost);

    const renderCanvas = await window.html2canvas(exportNode, {
      backgroundColor: exportBackground,
      useCORS: true,
      allowTaint: false,
      logging: false,
      scale: 1,
      width,
      height,
      windowWidth: width,
      windowHeight: height
    });

    let exportCanvas = renderCanvas;
    if (renderCanvas.width !== width || renderCanvas.height !== height) {
      const resizedCanvas = document.createElement('canvas');
      resizedCanvas.width = width;
      resizedCanvas.height = height;
      const resizedContext = resizedCanvas.getContext('2d');
      if (!resizedContext) {
        throw new Error('The browser could not prepare the export canvas.');
      }
      resizedContext.drawImage(renderCanvas, 0, 0, width, height);
      exportCanvas = resizedCanvas;
    }

    const pngBlob = await new Promise((resolve, reject) => {
      exportCanvas.toBlob((result) => {
        if (result) {
          resolve(result);
          return;
        }
        reject(new Error('Canvas export returned no image data.'));
      }, 'image/png');
    });

    const downloadUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  } catch (error) {
    console.error(error);
    alert('PNG export failed. Open the console to inspect the error.');
  } finally {
    if (exportHost && exportHost.parentNode) {
      exportHost.parentNode.removeChild(exportHost);
    }
    button.disabled = false;
    button.textContent = originalText;
  }
}
window.exportAd = exportAd;
</script>
</body>
</html>`;
}
function renderSquareMetrics(metrics) {
  return metrics.map((metric) => `
    <div class="metric-card">
      <div class="metric-value">
        <span>${escapeHtml(metric.value)}</span>
        ${renderMetricArrow(metric)}
      </div>
      <div class="metric-label">${escapeHtml(metric.label)}</div>
    </div>
  `).join('');
}

function renderVerticalMetrics(metrics) {
  return metrics.map((metric) => `
    <div class="metric-card">
      <div class="metric-value">
        <span>${escapeHtml(metric.value)}</span>
        ${renderMetricArrow(metric)}
      </div>
      <div class="metric-label">${escapeHtml(metric.label)}</div>
    </div>
  `).join('');
}

function renderMetricArrow(metric) {
  const direction = inferMetricDirection(metric);
  return `<svg class="arrow-up${direction === 'down' ? ' arrow-down' : ''}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 4 19 12h-5v8H10v-8H5l7-8Z" fill="currentColor"/></svg>`;
}

function inferMetricDirection(metric) {
  const value = String(metric.value || '').trim().toLowerCase();
  const label = String(metric.label || '').trim().toLowerCase();
  if (value.startsWith('-')) {
    return 'down';
  }
  if (/(decrease|decreased|reduction|reduced|lower|lowered|down|drop)/i.test(label)) {
    return 'down';
  }
  return 'up';
}

function responsiveHeadlineSize(text, format) {
  const length = text.length;
  if (format === 'square') {
    if (length > 115) return 54;
    if (length > 88) return 60;
    return 68;
  }

  if (length > 115) return 66;
  if (length > 90) return 72;
  return 80;
}

function findAsset(assets, role) {
  const asset = assets.find((entry) => entry.role === role);
  if (!asset) {
    throw new Error(`Missing required asset role: ${role}`);
  }
  return asset;
}

function findOptionalAsset(assets, role) {
  return assets.find((entry) => entry.role === role) || null;
}

function resolveClientLogoAsset(assets, variant) {
  if (variant === 'light') {
    return findOptionalAsset(assets, 'clientLogoLight') || findAsset(assets, 'clientLogo');
  }
  return findAsset(assets, 'clientLogo');
}

function compactCopy(text, maxLength) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return '';
  }
  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const slice = cleaned.slice(0, maxLength);
  const breakpoint = slice.lastIndexOf(' ');
  return `${slice.slice(0, breakpoint > 40 ? breakpoint : maxLength).trim()}...`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeInlineScript(value) {
  return String(value).replace(/<\/script/gi, '<\\/script');
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'project';
}



