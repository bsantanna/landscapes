import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveContained } from './path-safety.mjs';

const CLASHES = ['package.json', 'vite.config.js', 'src', 'tools', 'refs-plan.json'];
const SYSTEM_TEMP = path.resolve(os.tmpdir());

function isTrustedSystemPath(current) {
  if (current === '/tmp') return true;
  const relative = path.relative(current, SYSTEM_TEMP);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function assertRealDestinationPath(targetRoot) {
  const root = path.parse(targetRoot).root;
  let current = root;
  for (const segment of targetRoot.slice(root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch (error) {
      if (error.code === 'ENOENT') break;
      throw error;
    }
    if (stat.isSymbolicLink() && !isTrustedSystemPath(current)) {
      throw new Error('Destination path contains a symlink');
    }
  }
}

function assertRegularTree(root) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const source = path.join(root, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Refusing to copy symlink: ${source}`);
    if (entry.isDirectory()) assertRegularTree(source);
    else if (!entry.isFile()) throw new Error(`Refusing non-regular template entry: ${source}`);
  }
}

function copyTree(source, destination) {
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = resolveContained(destination, path.relative(destination, path.join(destination, entry.name)));
    if (entry.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      copyTree(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    } else {
      throw new Error(`Refusing non-regular template entry: ${from}`);
    }
  }
}

export function scaffoldLandscape(destination, { skillRoot }) {
  const template = resolveContained(skillRoot, 'templates', 'valley');
  if (!fs.statSync(template).isDirectory()) throw new Error('Valley template is missing');
  assertRegularTree(template);

  const targetRoot = path.resolve(destination);
  assertRealDestinationPath(targetRoot);
  let targetStat;
  try {
    targetStat = fs.lstatSync(targetRoot);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (targetStat?.isSymbolicLink() || (targetStat && !targetStat.isDirectory())) {
    throw new Error('Destination must be a real directory, not a symlink or file');
  }
  fs.mkdirSync(targetRoot, { recursive: true });
  for (const clash of CLASHES) {
    if (fs.existsSync(path.join(targetRoot, clash))) throw new Error(`Refusing to overwrite existing ${clash}`);
  }

  copyTree(template, targetRoot);
  const tools = resolveContained(targetRoot, 'tools');
  fs.mkdirSync(tools, { recursive: true });
  for (const file of ['landscape-hook.js', 'refs.mjs', 'capture.mjs', 'landscape-check.mjs', 'browser-utils.mjs', 'path-safety.mjs', 'report-utils.mjs']) {
    fs.copyFileSync(path.join(skillRoot, 'scripts', file), path.join(tools, file));
  }
  return targetRoot;
}

function main(argv) {
  if (argv.length !== 1 || argv[0].startsWith('--')) {
    throw new Error('Usage: node new-landscape.mjs <folder>');
  }
  const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const destination = scaffoldLandscape(argv[0], { skillRoot });
  console.log(`Created landscapes-threejs project at ${destination}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
