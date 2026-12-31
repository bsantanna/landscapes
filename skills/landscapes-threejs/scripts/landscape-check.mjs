import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertLocalUrl } from './path-safety.mjs';
import { createRunDirectory, escapeMarkdown, listReferenceImages } from './report-utils.mjs';
import { captureShots, contactSheetHtml, imageDataUrl, loadPlaywright, measureImages, openLocalPage, validateCameraList } from './browser-utils.mjs';

function parseOptions(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (!argument.startsWith('--')) throw new Error(`Unexpected argument: ${argument}`);
    const name = argument.slice(2);
    if (name === 'headed' || name === 'strict') options[name] = true;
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
  const target = assertLocalUrl(options.url, projectRoot);
  const chromium = await loadPlaywright(options.playwright || process.env.LANDSCAPES_PLAYWRIGHT);
  const viewport = dimensions(options.size || '1280x720');
  const run = createRunDirectory(path.resolve(options.out || '.landscapes-check'));
  const refsRoot = path.resolve(options.refs || 'refs');
  const { browser, page } = await openLocalPage(chromium, { target, projectRoot, viewport, headless: options.headed === true });
  try {
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => pageErrors.push(String(error.message || error)));
    page.on('requestfailed', (request) => failedRequests.push(request.url()));
    const hasHook = await page.waitForFunction(() => !!globalThis.__landscapesThree, null, { timeout: Number(options.wait || 4000) }).then(() => true, () => false);
    let rawCameras = [];
    if (hasHook) {
      await page.evaluate(() => Promise.race([
        Promise.resolve(globalThis.__landscapesThree.ready),
        new Promise((resolve) => setTimeout(resolve, 30000)),
      ])).catch(() => {});
      rawCameras = await page.evaluate(() => globalThis.__landscapesThree.cameras || []);
    }
    const hasCameraHook = hasHook && rawCameras.length > 0;
    const cameras = hasCameraHook ? validateCameraList(rawCameras) : ['default'];
    const shots = await captureShots(page, run, cameras, hasCameraHook);
    const referenceFiles = listReferenceImages(refsRoot);
    const shotSources = shots.map((shot) => ({ name: shot.name, src: imageDataUrl(run, path.relative(run, shot.file)) }));
    const referenceSources = referenceFiles.map((file) => ({ name: path.relative(refsRoot, file), src: imageDataUrl(refsRoot, path.relative(refsRoot, file)) }));
    const metricsPage = await browser.newPage();
    await metricsPage.setContent('<html><body></body></html>');
    const metrics = await measureImages(metricsPage, [...shotSources, ...referenceSources]);
    const shotMetrics = metrics.slice(0, shots.length);
    const referenceMetrics = metrics.slice(shots.length);
    const hard = [];
    const warn = [];
    const hasCanvas = await page.evaluate(() => !!document.querySelector('canvas')).catch(() => false);
    if (!hasCanvas) hard.push('No canvas was found on the local page');
    if (pageErrors.length) hard.push(`Page error: ${pageErrors[0]}`);
    if (consoleErrors.length) warn.push(`Console error: ${consoleErrors[0]}`);
    if (failedRequests.length) warn.push(`Failed request: ${failedRequests[0]}`);
    if (!hasHook) warn.push('No landscape camera hook was found; default screenshots were captured');
    if (!referenceFiles.length) warn.push('No reference images were found');
    for (let index = 0; index < shots.length; index++) {
      const metric = shotMetrics[index];
      if (metric.contrast < 0.025) hard.push(`${shots[index].name}: frame is nearly flat`);
      else if (metric.contrast < 0.09) warn.push(`${shots[index].name}: low contrast`);
    }
    const sheetShots = shots.map((shot, index) => ({ ...shot, file: shotSources[index].src, metrics: shotMetrics[index] }));
    const sheetReferences = referenceFiles.map((file, index) => ({ name: referenceSources[index].name, file: referenceSources[index].src, metrics: referenceMetrics[index] }));
    const sheet = await browser.newPage({ javaScriptEnabled: false });
    await sheet.setContent(contactSheetHtml({ target: target.href, shots: sheetShots, references: sheetReferences, hard, warn }));
    await sheet.screenshot({ path: resolveContained(run, 'contact-sheet.png'), fullPage: true });
    const report = { url: target.href, cameras, shots: sheetShots, references: sheetReferences, hard, warn, consoleErrors, pageErrors, failedRequests };
    fs.writeFileSync(resolveContained(run, 'report.json'), JSON.stringify(report, null, 2));
    const markdown = [
      '# landscapes-threejs report',
      '',
      `- URL: ${escapeMarkdown(target.href)}`,
      `- Cameras: ${escapeMarkdown(cameras.join(', '))}`,
      '',
      '## Must fix',
      ...(hard.length ? hard.map((item) => `- ${escapeMarkdown(item)}`) : ['- Nothing.']),
      '',
      '## Look at these',
      ...(warn.length ? warn.map((item) => `- ${escapeMarkdown(item)}`) : ['- Nothing flagged.']),
      '',
      '## Next',
      '',
      'Open contact-sheet.png and compare each view with its references.',
      '',
    ].join('\n');
    fs.writeFileSync(resolveContained(run, 'report.md'), markdown);
    console.log(`Report: ${path.join(run, 'report.md')}`);
    console.log(`Contact sheet: ${path.join(run, 'contact-sheet.png')}`);
    if (hard.length || (options.strict === true && warn.length)) process.exitCode = 1;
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
