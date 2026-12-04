import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pagePaths, robotsTxt, sitemapXml } from './sitemap.ts';

describe('sitemap', () => {
  it('lists every prerendered page but not live worlds or the not-found page', () => {
    const dist = mkdtempSync(join(tmpdir(), 'dist-'));
    for (const page of ['index.html', 'about/index.html', 'models/qwen/index.html', 'scenes/a/b/index.html', 'worlds/x/world/index.html', '404/index.html', '404.html']) {
      mkdirSync(join(dist, page, '..'), { recursive: true });
      writeFileSync(join(dist, page), '');
    }
    expect(pagePaths(dist)).toEqual(['/', '/about/', '/models/qwen/', '/scenes/a/b/']);
  });

  it('writes absolute URLs and points robots at the sitemap', () => {
    expect(sitemapXml('https://x.dev', ['/', '/about/'])).toContain('<loc>https://x.dev/about/</loc>');
    expect(robotsTxt('https://x.dev')).toContain('Sitemap: https://x.dev/sitemap.xml');
  });
});
