// Captures one still per camera from the live world (1920×1080 PNG), hero first.
// Usage: node scripts/capture-stills.ts <worldDir containing index.html> <outDir> [--headed]
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { meanLuma } from './lib/media.ts';
import { launch, serveWorld, waitReady } from './lib/world-browser.ts';

export async function captureStills(worldDir: string, outDir: string, headed = false): Promise<Map<string, string>> {
  mkdirSync(outDir, { recursive: true });
  const { url, server } = await serveWorld(worldDir);
  const browser = await launch(headed);
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(`${url}?hud=0&cam=hero`);
    if (!(await waitReady(page))) throw new Error(`${worldDir}: the world exposes no __worldTaste camera API`);
    await page.waitForTimeout(2000);
    const cameras: string[] = await page.evaluate(() => [...(window as any).__worldTaste.cameras]);
    const ordered = ['hero', ...cameras.filter((c) => c !== 'hero')].filter((c) => cameras.includes(c));
    const stills = new Map<string, string>();
    for (const camera of ordered) {
      await page.evaluate((c) => (window as any).__worldTaste.setCamera(c), camera);
      await page.waitForTimeout(1500); // let temporal effects (TAA, fog) settle
      const file = join(outDir, `${camera}.png`);
      await page.screenshot({ path: file });
      const luma = meanLuma(file, 0);
      if (luma < 8) throw new Error(`${file}: black capture (YAVG ${luma.toFixed(1)}); the world did not render`);
      stills.set(camera, file);
      console.log(`${camera}: captured`);
    }
    return stills;
  } finally {
    await browser.close();
    server.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [worldDir, outDir] = process.argv.slice(2);
  if (!worldDir || !outDir) {
    console.error('usage: node scripts/capture-stills.ts <worldDir> <outDir> [--headed]');
    process.exit(1);
  }
  await captureStills(worldDir, outDir, process.argv.includes('--headed'));
}
