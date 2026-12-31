import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scaffoldLandscape } from '../scripts/new-landscape.mjs';

const skillRoot = fileURLToPath(new URL('..', import.meta.url));
const script = fileURLToPath(new URL('../scripts/new-landscape.mjs', import.meta.url));

function tempDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-scaffold-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('scaffoldLandscape creates a usable starter without following template symlinks', async (t) => {
  const destination = path.join(tempDirectory(t), 'project');
  scaffoldLandscape(destination, { skillRoot });
  assert.ok(fs.existsSync(path.join(destination, 'package.json')));
  assert.ok(fs.existsSync(path.join(destination, 'src', 'main.js')));
  assert.ok(fs.existsSync(path.join(destination, 'tools', 'refs.mjs')));
  const hook = await import(pathToFileURL(path.join(destination, 'tools', 'landscape-hook.js')).href);
  assert.equal(typeof hook.installLandscapesThree, 'function');
  const refs = await import(pathToFileURL(path.join(destination, 'tools', 'refs.mjs')).href);
  assert.equal(typeof refs.collectReferences, 'function');
  const capture = await import(pathToFileURL(path.join(destination, 'tools', 'capture.mjs')).href);
  assert.ok(capture);
});

test('scaffoldLandscape preserves existing project files', (t) => {
  for (const clash of ['package.json', 'src']) {
    const destination = tempDirectory(t);
    const target = path.join(destination, clash);
    if (clash === 'src') fs.mkdirSync(target);
    else fs.writeFileSync(target, 'keep me');
    assert.throws(() => scaffoldLandscape(destination, { skillRoot }));
    if (clash === 'package.json') assert.equal(fs.readFileSync(target, 'utf8'), 'keep me');
    else assert.ok(fs.statSync(target).isDirectory());
  }
});

test('scaffoldLandscape rejects a symlinked template', (t) => {
  const root = tempDirectory(t);
  const outside = tempDirectory(t);
  fs.mkdirSync(path.join(root, 'templates'));
  fs.symlinkSync(outside, path.join(root, 'templates', 'valley'), 'dir');
  const destination = path.join(root, 'project');
  assert.throws(() => scaffoldLandscape(destination, { skillRoot: root }));
  assert.equal(fs.existsSync(path.join(destination, 'package.json')), false);
});

test('scaffoldLandscape rejects a symlinked destination', (t) => {
  const root = tempDirectory(t);
  const outside = tempDirectory(t);
  const destination = path.join(root, 'project');
  fs.symlinkSync(outside, destination, 'dir');
  assert.throws(() => scaffoldLandscape(destination, { skillRoot }));
  assert.equal(fs.existsSync(path.join(outside, 'package.json')), false);
});

test('scaffoldLandscape rejects a symlinked destination ancestor', (t) => {
  const root = tempDirectory(t);
  const outside = tempDirectory(t);
  const link = path.join(root, 'linked');
  fs.symlinkSync(outside, link, 'dir');
  const destination = path.join(link, 'project');
  assert.throws(() => scaffoldLandscape(destination, { skillRoot }));
  assert.equal(fs.existsSync(path.join(outside, 'project', 'package.json')), false);
});

test('the scaffolding CLI creates a project and reports success', (t) => {
  const destination = path.join(tempDirectory(t), 'cli-project');
  const result = spawnSync(process.execPath, [script, destination], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(destination, 'src', 'main.js')));
});
