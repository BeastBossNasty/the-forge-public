/**
 * Video exporter for ad previews.
 * Takes static preview HTML, injects CSS keyframe animations,
 * captures frames via Puppeteer, and stitches them into MP4 via ffmpeg.
 *
 * Usage:
 *   node src/export-video.mjs --project <name>                    # Export one project
 *   node src/export-video.mjs --project <name> --format square    # Square only (default: both)
 *   node src/export-video.mjs --project <name> --format vertical  # Vertical only
 *   node src/export-video.mjs --project <name> --fps 30           # Custom FPS (default: 30)
 *   node src/export-video.mjs --project <name> --duration 6       # Total duration in seconds (default: 6)
 */
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECTS_DIR = path.resolve(__dirname, '..', 'projects');

// Find ffmpeg
const FFMPEG = findFfmpeg();

function findFfmpeg() {
  // Check PATH first
  const cmd = os.platform() === 'win32' ? 'where' : 'which';
  try {
    const result = execFileSync(cmd, ['ffmpeg'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
    return result.split('\n')[0].trim();
  } catch { /* not in PATH */ }

  // Check winget install location
  const wingetBase = path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(wingetBase)) {
    const dirs = fs.readdirSync(wingetBase).filter(d => d.startsWith('Gyan.FFmpeg'));
    for (const d of dirs) {
      const entries = fs.readdirSync(path.join(wingetBase, d)).filter(e => e.startsWith('ffmpeg-'));
      for (const e of entries) {
        const candidate = path.join(wingetBase, d, e, 'bin', 'ffmpeg.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  throw new Error('ffmpeg not found. Install it via: winget install Gyan.FFmpeg');
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let project = null;
  let format = 'both'; // 'square', 'vertical', 'both'
  let fps = 30;
  let duration = 6;
  let exportDir = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--project' && args[i + 1]) project = args[++i];
    else if (args[i] === '--format' && args[i + 1]) format = args[++i];
    else if (args[i] === '--fps' && args[i + 1]) fps = parseInt(args[++i], 10);
    else if (args[i] === '--duration' && args[i + 1]) duration = parseFloat(args[++i]);
    else if (args[i] === '--export-dir' && args[i + 1]) exportDir = args[++i];
  }

  if (!exportDir) {
    const date = new Date().toISOString().slice(0, 10);
    exportDir = path.resolve(PROJECTS_DIR, '..', 'exports', date);
  } else {
    exportDir = path.resolve(exportDir);
  }

  return { project, format, fps, duration, exportDir };
}

/**
 * CSS animation keyframes injected into the preview HTML.
 * Elements animate in sequence: hero -> logo -> badge -> headline -> metrics -> summary/challenge -> CTA
 *
 * Timeline (for 6s total):
 *   0.0s - 0.8s : Hero image scales from 1.05 to 1.0 (subtle zoom settle)
 *   0.3s - 0.8s : Client logo fades in + slides down
 *   0.5s - 1.0s : Badge slides in from left
 *   0.8s - 1.6s : Headline fades up
 *   1.4s - 2.6s : Metrics count up (fade in staggered)
 *   2.2s - 3.0s : Summary/challenge fades in
 *   2.8s - 3.6s : CTA pulses in
 *   3.6s - 5.5s : Hold (everything visible)
 *   5.5s - 6.0s : Subtle overall brightness pulse on CTA
 */
function buildAnimationCSS(duration) {
  // Scale timing proportionally to duration
  const s = duration / 6;

  return `
    /* ===== VIDEO ANIMATION KEYFRAMES ===== */

    /* Kill any existing transitions */
    .ad-frame * { transition: none !important; }

    /* Hero image: gentle zoom settle with smooth reveal */
    .ad-frame .hero-image {
      opacity: 0;
      transform: scale(1.06);
      animation: heroReveal ${1.0 * s}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.0 * s}s forwards;
    }

    /* Client logo: fade in with subtle float down */
    .ad-frame .client-logo {
      opacity: 0;
      transform: translateY(-10px);
      animation: fadeSlideDown ${0.6 * s}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.2 * s}s forwards;
    }

    /* Badge: slide in from left with slight overshoot */
    .ad-frame .badge {
      opacity: 0;
      transform: translateX(-25px);
      animation: slideInLeft ${0.5 * s}s cubic-bezier(0.175, 0.885, 0.32, 1.1) ${0.4 * s}s forwards;
    }

    /* Voltage logo: smooth fade */
    .ad-frame .voltage-logo {
      opacity: 0;
      animation: simpleFadeIn ${0.5 * s}s ease-out ${0.5 * s}s forwards;
    }

    /* Headline: rise up with deceleration */
    .ad-frame .headline {
      opacity: 0;
      transform: translateY(20px);
      animation: fadeSlideUp ${0.8 * s}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${0.7 * s}s forwards;
    }

    /* Summary text: gentle rise */
    .ad-frame .summary,
    .ad-frame .support-line {
      opacity: 0;
      transform: translateY(12px);
      animation: fadeSlideUp ${0.6 * s}s ease-out ${1.2 * s}s forwards;
    }

    /* Challenge/quote box */
    .ad-frame .challenge-box,
    .ad-frame .quote-box {
      opacity: 0;
      transform: translateY(10px);
      animation: fadeSlideUp ${0.6 * s}s ease-out ${1.3 * s}s forwards;
    }

    /* Metric cards: staggered slide-up with scale pop */
    .ad-frame .metric-card:nth-child(1) {
      opacity: 0;
      transform: translateY(15px) scale(0.97);
      animation: metricReveal ${0.5 * s}s cubic-bezier(0.175, 0.885, 0.32, 1.05) ${1.5 * s}s forwards;
    }
    .ad-frame .metric-card:nth-child(2) {
      opacity: 0;
      transform: translateY(15px) scale(0.97);
      animation: metricReveal ${0.5 * s}s cubic-bezier(0.175, 0.885, 0.32, 1.05) ${1.8 * s}s forwards;
    }
    .ad-frame .metric-card:nth-child(3) {
      opacity: 0;
      transform: translateY(15px) scale(0.97);
      animation: metricReveal ${0.5 * s}s cubic-bezier(0.175, 0.885, 0.32, 1.05) ${2.1 * s}s forwards;
    }

    /* Footer row */
    .ad-frame .footer-row {
      opacity: 0;
      animation: simpleFadeIn ${0.5 * s}s ease-out ${2.0 * s}s forwards;
    }

    /* CTA: bouncy pop-in then subtle glow pulse */
    .ad-frame .cta,
    .ad-frame .vertical-cta {
      opacity: 0;
      transform: scale(0.85);
      animation: ctaPop ${0.7 * s}s cubic-bezier(0.175, 0.885, 0.32, 1.275) ${2.6 * s}s forwards,
                 ctaGlow ${1.5 * s}s ease-in-out ${4.2 * s}s 2;
    }

    /* ===== KEYFRAME DEFINITIONS ===== */

    @keyframes heroReveal {
      0% { opacity: 0; transform: scale(1.06); }
      40% { opacity: 1; }
      100% { opacity: 1; transform: scale(1); }
    }

    @keyframes fadeSlideDown {
      0% { opacity: 0; transform: translateY(-10px); }
      100% { opacity: 1; transform: translateY(0); }
    }

    @keyframes fadeSlideUp {
      0% { opacity: 0; transform: translateY(20px); }
      60% { opacity: 1; }
      100% { opacity: 1; transform: translateY(0); }
    }

    @keyframes slideInLeft {
      0% { opacity: 0; transform: translateX(-25px); }
      70% { opacity: 1; transform: translateX(3px); }
      100% { opacity: 1; transform: translateX(0); }
    }

    @keyframes simpleFadeIn {
      0% { opacity: 0; }
      100% { opacity: 1; }
    }

    @keyframes metricReveal {
      0% { opacity: 0; transform: translateY(15px) scale(0.97); }
      60% { opacity: 1; transform: translateY(-2px) scale(1.01); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes ctaPop {
      0% { opacity: 0; transform: scale(0.85); }
      50% { opacity: 1; transform: scale(1.06); }
      75% { transform: scale(0.98); }
      100% { opacity: 1; transform: scale(1); }
    }

    @keyframes ctaGlow {
      0%, 100% { filter: brightness(1); box-shadow: 0 0 0 0 rgba(255,255,255,0); }
      50% { filter: brightness(1.12); box-shadow: 0 4px 24px 4px rgba(0,0,0,0.1); }
    }
  `;
}

async function captureFrames(page, elementId, width, height, fps, duration) {
  const totalFrames = Math.ceil(fps * duration);
  const frameInterval = 1000 / fps; // ms per frame
  const frames = [];

  console.log(`    Capturing ${totalFrames} frames at ${fps}fps (${duration}s)...`);

  // Inject animation CSS and pause all animations at t=0
  await page.evaluate((css) => {
    const style = document.createElement('style');
    style.id = 'video-animations';
    style.textContent = css;
    document.head.appendChild(style);

    // Pause all animations initially
    document.querySelectorAll('.ad-frame, .ad-frame *').forEach(el => {
      el.style.animationPlayState = 'paused';
    });
  }, buildAnimationCSS(duration));

  // Wait a beat for styles to apply
  await new Promise(r => setTimeout(r, 200));

  // Capture each frame by stepping through animation time
  for (let frame = 0; frame < totalFrames; frame++) {
    const currentTime = (frame / fps);

    // Set animation delay offsets to simulate time progression
    await page.evaluate((time) => {
      document.querySelectorAll('.ad-frame, .ad-frame *').forEach(el => {
        const animations = el.getAnimations();
        animations.forEach(anim => {
          anim.currentTime = time * 1000;
        });
      });
    }, currentTime);

    // Small wait for rendering
    await new Promise(r => setTimeout(r, 16));

    // Screenshot the specific element
    const element = await page.$(`#${elementId}`);
    if (!element) throw new Error(`Element #${elementId} not found`);

    const screenshot = await element.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width, height },
    });

    frames.push(screenshot);

    if (frame % fps === 0) {
      process.stdout.write(`    Frame ${frame}/${totalFrames} (${currentTime.toFixed(1)}s)\r`);
    }
  }

  console.log(`    Captured ${frames.length} frames.                    `);
  return frames;
}

async function framesToMp4(frames, outputPath, fps, width, height) {
  console.log(`    Encoding MP4 with ffmpeg...`);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ad-video-'));

  try {
    // Write frames as numbered PNGs
    for (let i = 0; i < frames.length; i++) {
      const framePath = path.join(tmpDir, `frame-${String(i).padStart(5, '0')}.png`);
      fs.writeFileSync(framePath, frames[i]);
    }

    // Encode with ffmpeg
    const ffmpegArgs = [
      '-y',                                  // Overwrite output
      '-framerate', String(fps),             // Input framerate
      '-i', path.join(tmpDir, 'frame-%05d.png'), // Input pattern
      '-c:v', 'libx264',                    // H.264 codec
      '-pix_fmt', 'yuv420p',                // Standard pixel format for compatibility
      '-preset', 'medium',                   // Encoding speed/quality balance
      '-crf', '18',                          // High quality (lower = better, 18 is visually lossless)
      '-vf', `scale=${width}:${height}`,     // Ensure exact dimensions
      '-movflags', '+faststart',             // Web-optimized
      outputPath,
    ];

    execFileSync(FFMPEG, ffmpegArgs, { stdio: ['pipe', 'pipe', 'pipe'] });

    const stats = fs.statSync(outputPath);
    console.log(`    Encoded: ${path.basename(outputPath)} (${Math.round(stats.size / 1024)}KB)`);
  } finally {
    // Clean up temp frames
    const files = fs.readdirSync(tmpDir);
    for (const f of files) fs.unlinkSync(path.join(tmpDir, f));
    fs.rmdirSync(tmpDir);
  }
}

async function exportVideoProject(browser, projectName, format, fps, duration, exportDir) {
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

  const formats = [];
  if (format === 'both' || format === 'square') {
    formats.push({ id: 'ad-square', suffix: 'square-1080x1080', w: 1080, h: 1080 });
  }
  if (format === 'both' || format === 'vertical') {
    formats.push({ id: 'ad-vertical', suffix: 'vertical-1080x1920', w: 1080, h: 1920 });
  }

  const exported = [];

  for (const fmt of formats) {
    console.log(`\n  ${fmt.suffix}:`);
    const page = await browser.newPage();
    await page.setViewport({ width: fmt.w, height: fmt.h, deviceScaleFactor: 1 });

    // Load the preview page
    await page.goto(`file:///${previewFile.replace(/\\/g, '/')}`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);

    // Make the target ad frame fill the viewport for clean screenshots
    await page.evaluate((elId, w, h) => {
      const el = document.getElementById(elId);
      if (!el) throw new Error(`Element #${elId} not found`);

      // Hide everything else
      document.querySelectorAll('.page-shell > *').forEach(child => {
        child.style.display = 'none';
      });

      // Create a clean container
      const container = document.createElement('div');
      container.style.cssText = `position:fixed;top:0;left:0;width:${w}px;height:${h}px;overflow:hidden;z-index:99999;background:#000;`;

      const clone = el.cloneNode(true);
      clone.id = elId; // Keep the ID for animation targeting
      clone.style.cssText = `width:${w}px;height:${h}px;margin:0;transform:none;max-width:none;max-height:none;`;

      container.appendChild(clone);
      document.body.appendChild(container);

      // Remove original to avoid ID conflict
      el.id = elId + '-original';
    }, fmt.id, fmt.w, fmt.h);

    // Capture frames
    const frames = await captureFrames(page, fmt.id, fmt.w, fmt.h, fps, duration);

    // Encode to MP4
    const filename = `${projectName}-${fmt.suffix}.mp4`;
    const mp4Path = path.join(outputPath, filename);
    await framesToMp4(frames, mp4Path, fps, fmt.w, fmt.h);

    // Copy to export dir
    fs.copyFileSync(mp4Path, path.join(exportDir, filename));
    exported.push(filename);

    await page.close();
  }

  return exported;
}

async function main() {
  const { project, format, fps, duration, exportDir } = parseArgs(process.argv);

  if (!project) {
    console.error('Usage: node src/export-video.mjs --project <name> [--format square|vertical|both] [--fps 30] [--duration 6]');
    process.exit(1);
  }

  fs.mkdirSync(exportDir, { recursive: true });
  console.log(`Video export: ${project}`);
  console.log(`Format: ${format} | FPS: ${fps} | Duration: ${duration}s`);
  console.log(`ffmpeg: ${FFMPEG}\n`);

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const files = await exportVideoProject(browser, project, format, fps, duration, exportDir);
  await browser.close();

  console.log(`\nDone! ${files.length} video(s) exported to: ${exportDir}`);
  console.log(JSON.stringify({ exported: files.length, files, exportDir, project }));
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
