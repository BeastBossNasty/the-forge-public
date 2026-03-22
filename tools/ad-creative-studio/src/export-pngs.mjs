/**
 * PNG exporter for ad previews.
 * Uses Puppeteer to open preview HTML and trigger html2canvas export.
 *
 * Usage:
 *   node src/export-pngs.mjs --project <name>              # Export one project
 *   node src/export-pngs.mjs --project <name> --project <name2>  # Export multiple
 *   node src/export-pngs.mjs --all                          # Export every project in projects/
 *   node src/export-pngs.mjs --project <name> --export-dir <path>  # Custom export dir
 */
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECTS_DIR = path.resolve(__dirname, '..', 'projects');

function parseArgs(argv) {
  const args = argv.slice(2);
  const projects = [];
  let exportDir = null;
  let all = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--project' && args[i + 1]) {
      projects.push(args[++i]);
    } else if (args[i] === '--export-dir' && args[i + 1]) {
      exportDir = args[++i];
    } else if (args[i] === '--all') {
      all = true;
    }
  }

  if (all) {
    const dirs = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory() && !d.name.startsWith('_'))
      .map(d => d.name);
    projects.push(...dirs);
  }

  if (!exportDir) {
    const date = new Date().toISOString().slice(0, 10);
    exportDir = path.resolve(PROJECTS_DIR, '..', 'exports', date);
  } else {
    exportDir = path.resolve(exportDir);
  }

  return { projects, exportDir };
}

async function exportElement(page, elementId, width, height) {
  return page.evaluate(async (elId, w, h) => {
    if (!window.html2canvas) throw new Error('html2canvas not loaded');
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const element = document.getElementById(elId);
    if (!element) throw new Error(`Element #${elId} not found`);

    const bg = getComputedStyle(element).backgroundColor || '#ffffff';
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px;overflow:hidden;pointer-events:none;background:${bg}`;

    const clone = element.cloneNode(true);
    clone.id = elId + '-export-clone';
    Object.assign(clone.style, {
      width: w + 'px', height: h + 'px',
      margin: '0', transform: 'none', maxWidth: 'none', maxHeight: 'none',
    });
    host.appendChild(clone);
    document.body.appendChild(host);

    const canvas = await window.html2canvas(clone, {
      backgroundColor: bg, useCORS: true, allowTaint: true,
      logging: false, scale: 1,
      width: w, height: h, windowWidth: w, windowHeight: h,
    });

    let out = canvas;
    if (canvas.width !== w || canvas.height !== h) {
      const resized = document.createElement('canvas');
      resized.width = w;
      resized.height = h;
      resized.getContext('2d').drawImage(canvas, 0, 0, w, h);
      out = resized;
    }

    host.parentNode.removeChild(host);
    return out.toDataURL('image/png');
  }, elementId, width, height);
}

async function exportProject(browser, projectName, exportDir) {
  const outputPath = path.join(PROJECTS_DIR, projectName, 'output');
  if (!fs.existsSync(outputPath)) {
    console.log(`  SKIP ${projectName}: no output directory`);
    return [];
  }

  const previews = fs.readdirSync(outputPath).filter(f => f.startsWith('preview-') && f.endsWith('.html'));
  if (previews.length === 0) {
    console.log(`  SKIP ${projectName}: no preview HTML found`);
    return [];
  }

  const previewFile = path.join(outputPath, previews[0]);
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(`file:///${previewFile.replace(/\\/g, '/')}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);

  const exported = [];
  const formats = [
    { id: 'ad-square', suffix: 'square-1080x1080', w: 1080, h: 1080 },
    { id: 'ad-vertical', suffix: 'vertical-1080x1920', w: 1080, h: 1920 },
  ];

  for (const fmt of formats) {
    const filename = `${projectName}-${fmt.suffix}.png`;
    try {
      const dataUrl = await exportElement(page, fmt.id, fmt.w, fmt.h);
      const buffer = Buffer.from(dataUrl.split(',')[1], 'base64');

      // Save to project output folder
      fs.writeFileSync(path.join(outputPath, filename), buffer);
      // Save to consolidated export folder
      fs.writeFileSync(path.join(exportDir, filename), buffer);

      console.log(`  + ${filename} (${Math.round(buffer.length / 1024)}KB)`);
      exported.push(filename);
    } catch (err) {
      console.log(`  x ${filename}: ${err.message}`);
    }
  }

  await page.close();
  return exported;
}

async function main() {
  const { projects, exportDir } = parseArgs(process.argv);

  if (projects.length === 0) {
    console.error('Usage: node src/export-pngs.mjs --project <name> [--project <name2>] [--export-dir <path>]');
    console.error('       node src/export-pngs.mjs --all');
    process.exit(1);
  }

  fs.mkdirSync(exportDir, { recursive: true });
  console.log('Launching Puppeteer...');
  const browser = await puppeteer.launch({ headless: true });

  let total = 0;
  for (const project of projects) {
    console.log(`\nExporting: ${project}`);
    const files = await exportProject(browser, project, exportDir);
    total += files.length;
  }

  await browser.close();

  const result = { exported: total, exportDir, projects };
  console.log(`\nDone! ${total} PNGs exported to: ${exportDir}`);
  // Output JSON for programmatic consumption
  console.log('\n' + JSON.stringify(result));
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
