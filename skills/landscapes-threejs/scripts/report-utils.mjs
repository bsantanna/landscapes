import fs from 'node:fs';
import path from 'node:path';
import { resolveContained } from './path-safety.mjs';

const IMAGE = /\.(png|jpe?g|webp)$/i;
const MARKDOWN_SPECIAL = new Set(['\\', '`', '*', '_', '[', ']', '(', ')', '<', '>', '|', '#', '+', '-', '=', '~', '!']);
const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeMarkdown(value) {
  const text = String(value).replace(/\s+/g, ' ').trim();
  return Array.from(text, (character) => MARKDOWN_SPECIAL.has(character) ? `\\${character}` : character).join('');
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

export function createRunDirectory(outputRoot) {
  fs.mkdirSync(outputRoot, { recursive: true });
  const root = resolveContained(outputRoot, '.');
  const output = fs.mkdtempSync(path.join(root, 'run-'));
  fs.mkdirSync(path.join(output, 'shots'));
  return output;
}

export function listReferenceImages(refDir) {
  const root = path.resolve(refDir);
  let rootStat;
  try {
    rootStat = fs.lstatSync(root);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  if (rootStat.isSymbolicLink()) throw new Error('Reference root must not be a symlink');
  if (!rootStat.isDirectory()) return [];
  resolveContained(root, '.');

  const found = [];
  const addImage = (directory, name) => {
    const file = path.join(directory, name);
    const safeFile = resolveContained(root, path.relative(root, file));
    const stat = fs.lstatSync(safeFile);
    if (stat.isSymbolicLink()) throw new Error('Reference images must not be symlinks');
    if (stat.isFile() && IMAGE.test(name)) found.push(safeFile);
  };

  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const entryPath = path.join(root, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Reference directories must not be symlinks');
    if (entry.isFile()) {
      addImage(root, entry.name);
    } else if (entry.isDirectory()) {
      for (const nested of fs.readdirSync(entryPath, { withFileTypes: true })) {
        if (nested.name.startsWith('.')) continue;
        if (nested.isSymbolicLink()) throw new Error('Reference images must not be symlinks');
        if (nested.isFile()) addImage(entryPath, nested.name);
      }
    }
  }
  return found.sort();
}
