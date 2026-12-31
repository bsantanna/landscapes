import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const checkScript = fileURLToPath(new URL('../scripts/landscape-check.mjs', import.meta.url));
const captureScript = fileURLToPath(new URL('../scripts/capture.mjs', import.meta.url));

test('landscape-check CLI rejects a remote URL before loading Playwright', () => {
  const result = spawnSync(process.execPath, [checkScript, '--url', 'https://example.com', '--playwright', '/tmp/unused-playwright'], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /loopback/i);
});

test('capture CLI rejects a file outside the current project', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-capture-cli-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const outside = path.join(root, 'outside.html');
  fs.writeFileSync(outside, '<canvas></canvas>');
  const result = spawnSync(process.execPath, [captureScript, '--html', outside, '--playwright', '/tmp/unused-playwright'], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /file|project|contain/i);
  assert.doesNotMatch(result.stderr, /Cannot find module/);
});
