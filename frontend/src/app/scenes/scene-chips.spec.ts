import { describe, expect, it } from 'vitest';
import type { CatalogScene } from '../content/types';
import { chipsFor, chipKey, filterScenes } from './scene-chips';

const scene = (slug: string, updatedAt: string, worlds: number, tags: string[], skill = 'world-taste') =>
  ({ slug, updatedAt, tags, skill, worlds: Array(worlds).fill({}) }) as unknown as CatalogScene;
const scenes = [scene('a', '2026-12-03', 2, ['water']), scene('b', '2026-12-01', 5, ['desert'], 'other')];

describe('scene chips', () => {
  it('offers all, newest, most models, each tag and each skill', () => {
    expect(chipsFor(scenes).map(chipKey)).toEqual([
      'all', 'newest', 'most-models', 'tag:desert', 'tag:water', 'skill:other', 'skill:world-taste',
    ]);
  });

  it('filters and sorts', () => {
    expect(filterScenes(scenes, { kind: 'most-models' }).map((s) => s.slug)).toEqual(['b', 'a']);
    expect(filterScenes(scenes, { kind: 'newest' }).map((s) => s.slug)).toEqual(['a', 'b']);
    expect(filterScenes(scenes, { kind: 'tag', value: 'water' }).map((s) => s.slug)).toEqual(['a']);
    expect(filterScenes(scenes, { kind: 'skill', value: 'other' }).map((s) => s.slug)).toEqual(['b']);
  });
});
