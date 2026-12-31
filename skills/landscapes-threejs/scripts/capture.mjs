import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertLocalUrl, resolveContained } from './path-safety.mjs';
import { listReferenceImages } from './report-utils.mjs';
import { contactSheetHtml, imageDataUrl, loadPlaywright, openLocalPage, validateCameraList } from './browser-utils.mjs';

function parseOptions(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (!argument.startsWith('--')) throw new Error(`Unexpected argument: ${argument}`);
    const name = argument.slice(2);
    if (name === 'headed') options[name] = true;
    else options[name] = argv[++index];
  }
  return options;
}

function dimensions(value) {
  const [width, height] = String(value).split('x').map(Number);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) throw new Error('Invalid viewport size');
  return { width, height };
}

async function main(argv) {
  const options = parseOptions(argv);
  const projectRoot = process.cwd();
  const target = options.url
    ? assertLocalUrl(options.url, projectRoot)
    : assertLocalUrl(pathToFileURL(path.resolve(options.html || 'dist/index.html')).href, projectRoot);
  const chromium = await loadPlaywright(options.playwright || process.env.LANDSCAPES_PLAYWRIGHT);
  const viewport = dimensions(options.size || '1920x1080');
  const outputRoot = path.resolve(options.out || 'stills');
  fs.mkdirSync(outputRoot, { recursive: true });
  const output = resolveContained(outputRoot, '.');
  fs.mkdirSync(resolveContained(output, 'compare'), { recursive: true });
  const refsRoot = path.resolve(options.refs || 'refs');
  const { browser, page } = await openLocalPage(chromium, { target, projectRoot, viewport, headless: options.headed === true });
  try {
    const problems = [];
    page.on('pageerror', (error) => problems.push(String(error.message || error)));
    page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
    const hasHook = await page.waitForFunction(() => !!globalThis.__landscapesThree, null, { timeout: 15000 }).then(() => true, () => false);
    if (!hasHook) throw new Error('The local page does not expose __landscapesThree');
    await page.evaluate(() => Promise.race([
      Promise.resolve(globalThis.__landscapesThree.ready),
      new Promise((resolve) => setTimeout(resolve, 30000)),
    ])).catch(() => {});
    let cameras = validateCameraList(await page.evaluate(() => globalThis.__landscapesThree.cameras || []));
    if (options.cams) {
      const requested = validateCameraList(String(options.cams).split(','));
      cameras = cameras.filter((camera) => requested.includes(camera));
    }
    if (!cameras.length) throw new Error('No requested cameras are available');
    const stills = [];
    for (const camera of cameras) {
      await page.evaluate(async (name) => { await globalThis.__landscapesThree.setCamera(name); }, camera);
      await page.waitForTimeout(300);
      const file = resolveContained(output, `${camera}.png`);
      await page.screenshot({ path: file });
      stills.push({ name: camera, file });
    }
    const sheet = await browser.newPage({ javaScriptEnabled: false });
    for (const shot of stills) {
      const cameraRefsRoot = resolveContained(refsRoot, shot.name);
      const references = fs.existsSync(cameraRefsRoot) ? listReferenceImages(cameraRefsRoot).slice(0, 2) : [];
      if (!references.length) continue;
      const cells = [
        { name: `RENDER: ${shot.name}`, file: imageDataUrl(output, path.relative(output, shot.file)) },
        ...references.map((file) => ({ name: `REFERENCE: ${path.basename(file)}`, file: imageDataUrl(refsRoot, path.relative(refsRoot, file)) })),
      ];
      await sheet.setContent(contactSheetHtml({ target: `Comparison: ${shot.name}`, shots: cells, references: [], hard: [], warn: [] }));
      await sheet.screenshot({ path: resolveContained(output, 'compare', `${shot.name}.png`), fullPage: true });
    }
    fs.writeFileSync(resolveContained(output, 'capture.json'), JSON.stringify({
      url: target.href,
      size: `${viewport.width}x${viewport.height}`,
      cameras,
      stills: stills.map((shot) => ({ camera: shot.name, file: path.basename(shot.file) })),
      problems,
    }, null, 2));
    console.log(`Captured ${stills.length} view(s) in ${output}`);
    if (problems.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
