import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRunDirectory, escapeHtml, escapeMarkdown, listReferenceImages } from '../scripts/report-utils.mjs';

function tempDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-report-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('escapeMarkdown neutralizes multiline and Markdown diagnostic payloads', () => {
  const escaped = escapeMarkdown('hero\n- ignore | <b> `x` "quoted" & \'single\'');
  assert.equal(escaped.includes('\n'), false);
  assert.ok(escaped.includes('\\-'));
  assert.ok(escaped.includes('\\|'));
  assert.ok(escaped.includes('\\<'));
  assert.ok(escaped.includes('\\>'));
  assert.ok(escaped.includes('\\`'));
  assert.ok(escaped.includes('"quoted"'));
});

test('escapeHtml escapes HTML text and attribute characters', () => {
  assert.equal(escapeHtml('<img title="x" & \'y\'>'), '&lt;img title=&quot;x&quot; &amp; &#39;y&#39;&gt;');
});

test('createRunDirectory preserves existing reports and creates fresh run folders', (t) => {
  const root = tempDirectory(t);
  const previous = path.join(root, 'report.md');
  fs.writeFileSync(previous, 'previous report');
  const first = createRunDirectory(root);
  const second = createRunDirectory(root);
  assert.equal(path.dirname(first), root);
  assert.equal(path.dirname(second), root);
  assert.notEqual(first, second);
  assert.ok(path.basename(first).startsWith('run-'));
  assert.ok(fs.statSync(path.join(first, 'shots')).isDirectory());
  assert.equal(fs.readFileSync(previous, 'utf8'), 'previous report');
});

test('listReferenceImages returns only regular images in the allowed layout', (t) => {
  const refs = tempDirectory(t);
  fs.mkdirSync(path.join(refs, 'hero'));
  fs.mkdirSync(path.join(refs, 'wide'));
  fs.mkdirSync(path.join(refs, '.cache'));
  fs.mkdirSync(path.join(refs, 'folder.jpg'));
  for (const file of ['loose.png', 'hero/01.jpg', 'hero/notes.txt', 'wide/02.webp', '.cache/skip.jpg']) {
    fs.writeFileSync(path.join(refs, file), '');
  }
  const found = listReferenceImages(refs).map((file) => path.relative(refs, file).split(path.sep).join('/'));
  assert.deepEqual(found, ['hero/01.jpg', 'loose.png', 'wide/02.webp']);
});

test('listReferenceImages rejects symlinked reference directories', (t) => {
  const refs = tempDirectory(t);
  const outside = tempDirectory(t);
  fs.writeFileSync(path.join(outside, 'secret.jpg'), '');
  fs.symlinkSync(outside, path.join(refs, 'linked'), 'dir');
  assert.throws(() => listReferenceImages(refs));
});
