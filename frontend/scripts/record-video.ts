// Records a 32 s director-mode video of a world.
// Usage: node scripts/record-video.ts <worldDir containing index.html> <out.mp4> [--headed]
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { encodeVideo, meanLuma } from './lib/media.ts';
import { launch, serveWorld, waitReady } from './lib/world-browser.ts';

export async function recordVideo(worldDir: string, out: string, headed = false): Promise<void> {
  const { url, server } = await serveWorld(worldDir);
  const videoDir = mkdtempSync(join(tmpdir(), 'landscapes-rec-'));
  const browser = await launch(headed);
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const opened = Date.now();
    await page.goto(`${url}?hud=0&cam=hero`);
    await waitReady(page);
    const lead = (Date.now() - opened) / 1000 + 1;
    await page.waitForTimeout(1000);
    await page.keyboard.press('c');
    await page.waitForTimeout(32000);
    await context.close();
    const [raw] = readdirSync(videoDir).filter((f) => f.endsWith('.webm'));
    if (!raw) throw new Error(`${worldDir}: Playwright produced no recording`);
    encodeVideo(join(videoDir, raw), out, lead);
    const luma = meanLuma(out, 0.5);
    if (luma < 8) throw new Error(`${out}: first frame is black (YAVG ${luma.toFixed(1)}); the world did not render`);
    console.log(`${out}: recorded (first-frame YAVG ${luma.toFixed(1)})`);
  } finally {
    await browser.close();
    server.close();
    rmSync(videoDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [worldDir, out] = process.argv.slice(2);
  if (!worldDir || !out) {
    console.error('usage: node scripts/record-video.ts <worldDir> <out.mp4> [--headed]');
    process.exit(1);
  }
  await recordVideo(worldDir, out, process.argv.includes('--headed'));
}
