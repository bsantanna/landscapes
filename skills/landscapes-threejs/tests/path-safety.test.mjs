import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { assertLocalUrl, cameraId, resolveContained } from '../scripts/path-safety.mjs';

function tempDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-path-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('cameraId accepts strict camera identifiers', () => {
  assert.equal(cameraId('hero'), 'hero');
  assert.equal(cameraId('detail_2'), 'detail_2');
  assert.equal(cameraId('motion-shot'), 'motion-shot');
});

test('cameraId rejects traversal, formatting, and oversized identifiers', () => {
  for (const value of ['../hero', '/tmp/hero', 'Hero', 'hero name', '', 'a'.repeat(65), null, 42]) {
    assert.throws(() => cameraId(value), undefined, String(value));
  }
});

test('resolveContained returns a nested path beneath the root', (t) => {
  const root = tempDirectory(t);
  assert.equal(resolveContained(root, 'shots', 'hero.png'), path.join(root, 'shots', 'hero.png'));
});

test('resolveContained rejects traversal and absolute outside paths', (t) => {
  const root = tempDirectory(t);
  assert.throws(() => resolveContained(root, '../outside.png'));
  assert.throws(() => resolveContained(root, path.join(os.tmpdir(), 'outside.png')));
});

test('resolveContained rejects a symlink escape', (t) => {
  const root = tempDirectory(t);
  const outside = tempDirectory(t);
  fs.symlinkSync(outside, path.join(root, 'linked'), 'dir');
  assert.throws(() => resolveContained(root, 'linked', 'private.png'));
});

test('assertLocalUrl permits loopback HTTP and project-contained files', (t) => {
  const project = tempDirectory(t);
  const inside = path.join(project, 'dist', 'index.html');
  fs.mkdirSync(path.dirname(inside), { recursive: true });
  fs.writeFileSync(inside, '<canvas></canvas>');
  assert.equal(assertLocalUrl('http://localhost:5173', project).hostname, 'localhost');
  assert.equal(assertLocalUrl('http://127.0.0.1:5173', project).hostname, '127.0.0.1');
  assert.equal(assertLocalUrl(pathToFileURL(inside).href, project).protocol, 'file:');
});

test('assertLocalUrl rejects remote hosts and files outside the project', (t) => {
  const project = tempDirectory(t);
  const outside = tempDirectory(t);
  const outsideFile = path.join(outside, 'secret.html');
  fs.writeFileSync(outsideFile, 'secret');
  for (const value of ['https://example.com', 'http://localhost.evil.com', pathToFileURL(outsideFile).href]) {
    assert.throws(() => assertLocalUrl(value, project), undefined, value);
  }
});
