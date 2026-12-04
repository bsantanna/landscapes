// The pre-rendered not-found page becomes the root 404.html, which the server returns with a
// 404 status for missing pages (landscapes/site.py).
import { renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(import.meta.dirname, '..', 'dist', 'frontend', 'browser');
const folder = join(DIST, '404');

renameSync(join(folder, 'index.html'), join(DIST, '404.html'));
rmSync(folder, { recursive: true });
