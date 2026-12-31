import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { assertLocalUrl, cameraId, resolveContained } from './path-safety.mjs';
import { escapeHtml } from './report-utils.mjs';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

export function validateCameraList(value) {
  if (!Array.isArray(value)) throw new TypeError('Browser cameras must be an array');
  const ids = value.map(cameraId);
  if (new Set(ids).size !== ids.length) throw new Error('Browser cameras must be unique');
  return ids;
}

export async function loadPlaywright(explicitPath) {
  if (!explicitPath) throw new Error('Pass --playwright with an explicit trusted Playwright module path');
  const resolved = createRequire(import.meta.url).resolve(path.resolve(explicitPath));
  const module = await import(pathToFileURL(resolved).href);
  const chromium = module.chromium ?? module.default?.chromium;
  if (!chromium) throw new Error('The supplied module does not export Playwright chromium');
  return chromium;
}

export function imageDataUrl(root, relativePath) {
  const file = resolveContained(root, relativePath);
  const stat = fs.lstatSync(file);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('Images must be regular files');
  const mime = MIME[path.extname(file).toLowerCase()];
  if (!mime) throw new Error('Unsupported image extension');
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}

export async function restrictPageRequests(page, target, projectRoot) {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    let allowed = url.protocol === 'data:' || url.protocol === 'blob:';
    if (url.protocol === 'file:') {
      try {
        assertLocalUrl(url.href, projectRoot);
        allowed = true;
      } catch {
        allowed = false;
      }
    } else if (url.protocol === 'http:' || url.protocol === 'https:') {
      allowed = url.origin === target.origin;
    }
    return allowed ? route.continue() : route.abort();
  });
}

export async function openLocalPage(chromium, { target, projectRoot, viewport, headless }) {
  const browser = await chromium.launch({ headless, args: ['--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await restrictPageRequests(page, target, projectRoot);
  await page.goto(target.href, { waitUntil: 'load', timeout: 60000 });
  return { browser, page };
}

export async function captureShots(page, runDirectory, cameras, hasHook) {
  const shots = [];
  for (const id of cameras) {
    if (hasHook) {
      await page.evaluate(async (camera) => {
        await globalThis.__landscapesThree.setCamera(camera);
      }, id);
      await page.waitForTimeout(300);
    }
    const file = resolveContained(runDirectory, 'shots', `${id}.png`);
    await page.screenshot({ path: file });
    shots.push({ name: id, file });
  }
  return shots;
}

export async function measureImages(page, sources) {
  return page.evaluate(async (items) => Promise.all(items.map(async ({ src, name }) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const scale = Math.min(1, 320 / image.width);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    let sum = 0;
    let sumSquared = 0;
    let count = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const luminance = (pixels[index] * 0.2126 + pixels[index + 1] * 0.7152 + pixels[index + 2] * 0.0722) / 255;
      sum += luminance;
      sumSquared += luminance * luminance;
      count++;
    }
    const mean = sum / Math.max(1, count);
    return {
      name,
      width: image.width,
      height: image.height,
      brightness: Number(mean.toFixed(3)),
      contrast: Number(Math.sqrt(Math.max(0, sumSquared / Math.max(1, count) - mean * mean)).toFixed(3)),
    };
  })), sources);
}

export function contactSheetHtml({ target, shots, references, hard, warn }) {
  const card = (item) => `<figure><img src="${escapeHtml(item.file)}"><figcaption><b>${escapeHtml(item.name)}</b>${item.metrics ? ` · bright ${escapeHtml(item.metrics.brightness)} · contrast ${escapeHtml(item.metrics.contrast)}` : ''}</figcaption></figure>`;
  const flags = (items, className, marker) => items.map((item) => `<li class="${className}">${marker} ${escapeHtml(item)}</li>`).join('');
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>
    body{margin:0;padding:24px;background:#101214;color:#eee;font:14px system-ui,sans-serif} h1{font-size:22px} .meta{color:#aaa;margin-bottom:20px}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px} figure{margin:0;background:#202328} img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
    figcaption{padding:8px;color:#ccc}.bad{color:#ff9b8a}.warn{color:#f2c46d}
  </style></head><body><h1>landscapes-threejs check</h1><div class="meta">${escapeHtml(target)}</div>
  <ul>${flags(hard, 'bad', '✕')}${flags(warn, 'warn', '!')}</ul>
  <h2>Captured views</h2><div class="grid">${shots.map(card).join('')}</div>
  ${references.length ? `<h2>References</h2><div class="grid">${references.map(card).join('')}</div>` : ''}
  </body></html>`;
}
