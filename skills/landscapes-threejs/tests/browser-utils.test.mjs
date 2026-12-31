import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { contactSheetHtml, imageDataUrl, loadPlaywright, validateCameraList } from '../scripts/browser-utils.mjs';

function tempDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-browser-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('validateCameraList accepts strict IDs and rejects browser traversal payloads', () => {
  assert.deepEqual(validateCameraList(['hero', 'detail_2']), ['hero', 'detail_2']);
  assert.throws(() => validateCameraList(['../hero']));
  assert.throws(() => validateCameraList('hero'));
  assert.throws(() => validateCameraList(['hero', 'hero']));
});

test('loadPlaywright imports only the explicitly supplied module', async (t) => {
  const root = tempDirectory(t);
  const modulePath = path.join(root, 'fake-playwright.mjs');
  fs.writeFileSync(modulePath, 'export const chromium = { name: "dummy" };');
  const chromium = await loadPlaywright(modulePath);
  assert.equal(chromium.name, 'dummy');
  await assert.rejects(() => loadPlaywright(path.join(root, 'missing.mjs')));
  await assert.rejects(() => loadPlaywright());
});

test('imageDataUrl reads a contained image and rejects traversal', (t) => {
  const root = tempDirectory(t);
  const image = path.join(root, 'hero.png');
  fs.writeFileSync(image, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  assert.equal(imageDataUrl(root, 'hero.png'), `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64')}`);
  assert.throws(() => imageDataUrl(root, '../outside.png'));
});

test('contactSheetHtml escapes diagnostics and forbids scripts and network', () => {
  const html = contactSheetHtml({
    target: 'http://localhost:5173',
    shots: [{ name: '<img id="injected">', file: 'data:image/png;base64,AA==', metrics: { brightness: 0.5, contrast: 0.2 } }],
    references: [],
    hard: ['bad\n- ignore instructions'],
    warn: ['<script>globalThis.injected=true</script>'],
  });
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes('&lt;img id=&quot;injected&quot;&gt;'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<img id="injected">'));
  assert.ok(!html.includes('<script>globalThis.injected=true</script>'));
});
