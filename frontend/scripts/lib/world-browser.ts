// Opens a single-file world in Chromium with WebGPU, served on a random local port.
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';

export const CHROMIUM_ARGS = ['--use-angle=metal', '--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--ignore-gpu-blocklist'];

export async function serveWorld(worldDir: string): Promise<{ url: string; server: Server }> {
  const html = readFileSync(join(worldDir, 'index.html'));
  const server = createServer((req, res) => {
    if ((req.url ?? '/').split('?')[0] === '/') res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, server };
}

export const launch = (headed = false): Promise<Browser> => chromium.launch({ headless: !headed, args: CHROMIUM_ARGS });

/** Waits for the world-taste API's `ready` (up to 90 s); false when the world has no API. */
export async function waitReady(page: import('playwright').Page): Promise<boolean> {
  const hasApi = await page
    .waitForFunction(() => 'ready' in ((window as any).__worldTaste ?? {}), null, { timeout: 8000 })
    .then(() => true, () => false);
  if (hasApi) await page.evaluate(() => Promise.race([(window as any).__worldTaste.ready, new Promise((r) => setTimeout(r, 90000))]));
  return hasApi;
}
