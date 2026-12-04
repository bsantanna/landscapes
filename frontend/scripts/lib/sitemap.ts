// sitemap.xml and robots.txt from the prerendered pages, so every new scene, world and model
// page is listed without a hand-kept list.
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Folders of build output that are not pages to list: the live worlds, media and data. */
const SKIP = new Set(['worlds', 'timelines', 'media', '404']);

/** Site paths ("/", "/about/", ...) of every prerendered index.html under `dist`. */
export function pagePaths(dist: string): string[] {
  const paths: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!(dir === dist && SKIP.has(entry.name))) walk(full);
      } else if (entry.name === 'index.html') {
        const rel = relative(dist, dir).split(sep).join('/');
        paths.push(rel ? `/${rel}/` : '/');
      }
    }
  };
  walk(dist);
  return paths.sort();
}

export function sitemapXml(origin: string, paths: string[]): string {
  const urls = paths.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}
