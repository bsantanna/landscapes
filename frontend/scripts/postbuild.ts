// The pre-rendered not-found page becomes the root 404.html, which the server returns with a
// 404 status for missing pages (landscapes/site.py).
import { renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE_ORIGIN } from '../src/app/site-config.ts';
import { pagePaths, robotsTxt, sitemapXml } from './lib/sitemap.ts';

const DIST = join(import.meta.dirname, '..', 'dist', 'frontend', 'browser');
const folder = join(DIST, '404');

renameSync(join(folder, 'index.html'), join(DIST, '404.html'));
rmSync(folder, { recursive: true });

// Search engines find every prerendered page from here.
writeFileSync(join(DIST, 'sitemap.xml'), sitemapXml(SITE_ORIGIN, pagePaths(DIST)));
writeFileSync(join(DIST, 'robots.txt'), robotsTxt(SITE_ORIGIN));
