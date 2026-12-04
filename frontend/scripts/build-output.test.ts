// Checks the static build in dist/frontend/browser. Run after `npm run build:site`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Catalog } from '../src/app/content/types.ts';

const DIST = join(import.meta.dirname, '..', 'dist', 'frontend', 'browser');
const read = (path: string) => readFileSync(join(DIST, path), 'utf8');
const catalog: Catalog = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'generated', 'catalog.json'), 'utf8'));
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ');
const firstWords = (html: string) => textOf(html).trim().split(' ').slice(0, 8).join(' ');

describe('build output', () => {
  it('prerenders the home page into index.html', () => {
    const html = read('index.html');
    expect(html).toMatch(/<app-root[^>]*>\s*<\S/);
    expect(html).not.toMatch(/<app-root[^>]*>\s*<\/app-root>/);
    expect(html).toMatch(/<h1[^>]*>[^<]*Local AI models, making worlds/);
    for (const scene of catalog.scenes) expect(html).toContain(scene.title);
  });

  it('stacks the scenes in one carousel per month, titled with the month and year', () => {
    const html = read('index.html');
    const months = new Set(
      catalog.scenes.map((s) => {
        const first = s.worlds.map((w) => w.startedAt).sort()[0];
        return new Date(first).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      }),
    );
    for (const month of months) expect(html).toMatch(new RegExp(`<h2[^>]*>\\s*${month}\\s*</h2>`));
    expect(html.match(/data-testid="scene-carousel"/g)?.length).toBe(months.size);
  });

  it('publishes the not-found page as 404.html at the root', () => {
    expect(existsSync(join(DIST, '404.html'))).toBe(true);
    expect(existsSync(join(DIST, '404', 'index.html'))).toBe(false);
    expect(read('404.html')).toMatch(/<h1[^>]*>\s*Page not found/);
  });

  it('prerenders the About page with its sections and credits', () => {
    const html = read('about/index.html');
    expect(html).toContain('Lab environment');
    expect(html).toContain('Model runtime:');
    expect(html).toContain('href="https://github.com/btech-software/agent-lab"');
    expect(html).toContain('Recipe');
    expect(html).toContain('href="https://github.com/ashhart/TensorFold"');
    expect(html).toContain('href="https://github.com/MiaAI-Lab"');
    expect(html).toContain('href="https://github.com/StarKnightt/world-taste"');
    expect(html).toContain('href="https://omp.sh"');
    expect(html).toContain('href="https://github.com/bsantanna"');
    expect(html).toContain('href="https://huggingface.co/Qwen/Qwen3.8-Flash-Next"');
    expect(html).toContain('href="https://github.com/MiaAI-Lab/Qwen3.8-Flash-Next-Single-DGX-Spark-TensorFold"');
    expect(html).toContain('href="https://thinkingmachines.ai/?ref=https%3A%2F%2Flandscapes.btech.software%2Fabout%2F"');
    expect(html).toContain('href="https://x.com/brnsantanna"');
    expect(html).toContain('respective owners');
    expect(html).toContain('not affiliated');
  });

  it('prerenders the Privacy Policy with the facts a visitor is owed', () => {
    const text = textOf(read('privacy/index.html'));
    for (const fact of ['Privacy Policy', 'Microsoft Clarity', 'United States', 'one year', 'Autoriteit Persoonsgegevens', 'Data Privacy Framework']) {
      expect(text).toContain(fact);
    }
    expect(read('privacy/index.html')).toContain('href="https://github.com/bsantanna/landscapes/issues"');
    // A legal basis for each purpose (GDPR Art. 13(1)(c)), and an honest account of withdrawing consent.
    expect(text).toContain('Article 6(1)(f)');
    expect(text).toContain('Article 6(1)(a)');
    expect(text).toContain('reloads without it');
  });

  it('prerenders the Terms of Use', () => {
    const text = textOf(read('terms/index.html'));
    for (const fact of ['Terms of Use', 'not affiliated', 'Apache', 'the Netherlands']) expect(text).toContain(fact);
  });

  it('links the legal pages from the footer, and never prerenders the cookie banner', () => {
    const html = read('index.html');
    expect(html).toContain('href="/privacy/"');
    expect(html).toContain('href="/terms/"');
    expect(html).not.toContain('aria-label="Cookie consent"');
    // The publisher's own company sits beside this line, so it must name third parties only.
    expect(textOf(html)).toContain('Not affiliated with any model maker or other third-party company shown.');
  });

  it.each(catalog.scenes.map((s) => [s.slug, s] as const))('prerenders scene %s with og:image', (slug, scene) => {
    const html = read(`scenes/${slug}/index.html`);
    expect(html).toContain('property="og:image"');
    expect(html).toContain(`<h1 class="mt-1 text-3xl font-bold tracking-tight sm:text-5xl">${scene.title}</h1>`);
    for (const world of scene.worlds) expect(html).toContain(world.model.name);
  });

  const worlds = catalog.scenes.flatMap((s) => s.worlds.map((w) => [`${s.slug}/${w.model.slug}`, w] as const));
  it.each(worlds)('prerenders world %s with og:image, its report and the live world', (path, world) => {
    const html = read(`scenes/${path}/index.html`);
    expect(html).toContain('property="og:image"');
    expect(textOf(html)).toContain(firstWords(world.reportHtml));
    expect(existsSync(join(DIST, world.media.world))).toBe(true);
    expect(existsSync(join(DIST, world.media.video))).toBe(true);
    expect(html).toContain('data-testid="timeline"');
    const calls = JSON.parse(read(world.media.timeline)) as { t: number; d: number; phase: number }[];
    expect(calls.length).toBeGreaterThanOrEqual(world.figures.turns);
    expect(new Set(calls.map((c) => c.phase)).size).toBe(world.adjustments.length + 1);
  });

  const models = [...new Map(catalog.scenes.flatMap((s) => s.worlds.map((w) => [w.model.slug, w.model] as const))).values()];
  const pages = [
    'index.html',
    'about/index.html',
    'models/index.html',
    ...models.map((m) => `models/${m.slug}/index.html`),
    ...catalog.scenes.map((s) => `scenes/${s.slug}/index.html`),
    ...worlds.map(([path]) => `scenes/${path}/index.html`),
  ];

  it.each(pages)('gives %s a canonical URL, a description and structured data', (page) => {
    const html = read(page);
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/[^"]+\/">/);
    expect(html).toMatch(/<meta name="description" content="[^"]{50,}"/);
    const ld = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
    expect(JSON.parse(ld![1])['@graph'].length).toBeGreaterThan(0);
    expect(html).not.toContain('name="robots"');
  });

  it('marks every world page as a video for search engines', () => {
    for (const [path] of worlds) expect(read(`scenes/${path}/index.html`)).toContain('"@type":"VideoObject"');
  });

  it('prerenders the leaderboard and a page per model, linked from the header', () => {
    const board = textOf(read('models/index.html'));
    for (const m of models) {
      expect(board).toContain(m.name);
      expect(textOf(read(`models/${m.slug}/index.html`))).toContain(`${m.name} for 3D coding`);
    }
    expect(read('index.html')).toContain('href="/models/"');
  });

  it('keeps the not-found page out of search results', () => {
    expect(read('404.html')).toContain('<meta name="robots" content="noindex">');
    expect(read('404.html')).not.toContain('rel="canonical"');
  });

  it('lists every page in sitemap.xml and points robots.txt at it', () => {
    const sitemap = read('sitemap.xml');
    for (const page of pages) expect(sitemap).toContain(`/${page.replace(/index\.html$/, '')}</loc>`);
    expect(sitemap).not.toContain('/worlds/');
    expect(sitemap).not.toContain('404');
    expect(read('robots.txt')).toContain('Sitemap: https://landscapes.btech.software/sitemap.xml');
  });

  it('is an English page titled landscapes', () => {
    const html = read('index.html');
    expect(html).toContain('<html lang="en"');
    expect(html).toMatch(/<title>[^<]*landscapes[^<]*<\/title>/);
  });
});
