import { describe, expect, it } from 'vitest';
import { CATALOG } from '../content/catalog';
import { homeText, sceneText, worldText } from './seo-text';
import { breadcrumbs, serialize, video } from './structured-data';

const scene = CATALOG.scenes[0];
const world = scene.worlds[0];

describe('seo text', () => {
  it('leads every page with what people comparing local LLMs search for', () => {
    const pages = [homeText(), sceneText(scene), worldText(world, scene)];
    for (const page of pages) {
      expect(page.title).toMatch(/three\.js/);
      expect(page.title + page.description).toMatch(/local LLM/);
      expect(page.description.length).toBeLessThanOrEqual(300);
    }
  });

  it('names the model on its world page only, never listing or counting models elsewhere', () => {
    expect(worldText(world, scene).title).toContain(world.model.name);
    expect(worldText(world, scene).title).toContain(scene.title);
    for (const page of [homeText(), sceneText(scene)]) {
      for (const w of scene.worlds) expect(page.title + page.description).not.toContain(w.model.name);
      expect(page.title + page.description).not.toMatch(/\d+ local LLMs?/);
    }
  });

  it('counts human fixes in the singular and plural', () => {
    const one = { ...world, adjustments: [world.adjustments[0] ?? ({} as never)] };
    expect(worldText(one, scene).description).toContain('1 human fix.');
    expect(worldText({ ...world, adjustments: [] }, scene).description).toContain('0 human fixes.');
  });
});

describe('structured data', () => {
  it('describes a world as a video with absolute URLs', () => {
    const data = video(world, scene, 'd');
    expect(data['@type']).toBe('VideoObject');
    expect(data['thumbnailUrl']).toMatch(/^https:\/\/.+\.webp$/);
    expect(data['contentUrl']).toMatch(/^https:\/\/.+\.mp4$/);
    expect(data['uploadDate']).toBe(world.summaryAt);
  });

  it('numbers breadcrumbs from 1', () => {
    const list = breadcrumbs([['Scenes', '/'], [scene.title, `/scenes/${scene.slug}/`]]);
    expect((list['itemListElement'] as { position: number }[]).map((i) => i.position)).toEqual([1, 2]);
  });

  it('can never close its script tag', () => {
    const body = serialize([{ '@type': 'Thing', name: '</script><script>alert(1)</script>' }]);
    expect(body).not.toContain('</script>');
    expect(JSON.parse(body)['@graph'][0].name).toContain('</script>');
  });
});
