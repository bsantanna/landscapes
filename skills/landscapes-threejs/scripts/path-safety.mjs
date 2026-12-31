import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CAMERA_ID = /^[a-z0-9_-]+$/;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function cameraId(value) {
  if (typeof value !== 'string' || value.length > 64 || !CAMERA_ID.test(value)) {
    throw new TypeError('Camera ID must be a lowercase slug of at most 64 characters');
  }
  return value;
}

export function resolveContained(root, ...segments) {
  if (typeof root !== 'string' || root.length === 0) {
    throw new TypeError('A root directory is required');
  }
  const rootPath = path.resolve(root);
  if (!fs.statSync(rootPath).isDirectory()) {
    throw new Error('Containment root must be a directory');
  }
  const candidate = path.resolve(rootPath, ...segments);
  const relative = path.relative(rootPath, candidate);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error('Path escapes the containment root');
  }

  let current = rootPath;
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch (error) {
      if (error.code === 'ENOENT') break;
      throw error;
    }
    if (stat.isSymbolicLink()) {
      throw new Error('Symbolic links are not allowed in contained paths');
    }
    if (current !== candidate && !stat.isDirectory()) {
      throw new Error('A path component is not a directory');
    }
  }
  return candidate;
}

export function assertLocalUrl(value, projectRoot) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new TypeError('Invalid browser URL');
  }
  if (url.username || url.password) {
    throw new Error('Browser URLs must not contain credentials');
  }
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    if (!LOOPBACK_HOSTS.has(url.hostname)) {
      throw new Error('Browser HTTP URLs must use loopback hosts');
    }
    return url;
  }
  if (url.protocol === 'file:') {
    resolveContained(projectRoot, fileURLToPath(url));
    return url;
  }
  throw new Error('Browser URL must be loopback HTTP(S) or a project file');
}
