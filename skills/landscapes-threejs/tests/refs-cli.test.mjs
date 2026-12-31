import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('refs CLI rejects a traversal plan instead of exiting successfully', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-refs-cli-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const plan = path.join(root, 'plan.json');
  fs.writeFileSync(plan, JSON.stringify({ '../outside': ['lake'] }));
  const script = fileURLToPath(new URL('../scripts/refs.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script, '--plan', plan, '--out', path.join(root, 'refs')], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Camera ID/);
});
