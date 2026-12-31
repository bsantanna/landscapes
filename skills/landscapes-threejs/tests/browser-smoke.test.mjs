import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const playwrightPath = process.env.LANDSCAPES_PLAYWRIGHT;

test('capture CLI renders a trusted local fixture', { skip: playwrightPath ? false : 'Set LANDSCAPES_PLAYWRIGHT to an explicit Playwright module path' }, (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-browser-smoke-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const html = path.join(root, 'index.html');
  fs.writeFileSync(html, `<!doctype html><canvas></canvas><script>
    window.__landscapesThree = { ready: Promise.resolve(), cameras: ['hero'], setCamera() {} };
  </script>`);
  const capture = fileURLToPath(new URL('../scripts/capture.mjs', import.meta.url));
  const out = path.join(root, 'stills');
  const result = spawnSync(process.execPath, [capture, '--html', html, '--playwright', playwrightPath, '--out', out], {
    encoding: 'utf8',
    timeout: 120000,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.ok(fs.existsSync(path.join(out, 'hero.png')));
  assert.ok(fs.existsSync(path.join(out, 'capture.json')));
});
