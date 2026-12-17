import { describe, expect, it } from 'vitest';
import { neighbours, sceneBySlug, worldBySlugs } from './catalog';
import type { Catalog } from './types';

const world = (slug: string) => ({ model: { slug }, sceneSlug: 's' }) as Catalog['scenes'][0]['worlds'][0];
const catalogOf = (...slugs: string[]): Catalog => ({
  scenes: [{ slug: 's', worlds: slugs.map(world) } as Catalog['scenes'][0]],
});

describe('catalog', () => {
  it('resolves the GLM world of the cabin scene', () => {
    expect(sceneBySlug('sunset-valley')?.title).toBe('Sunset valley');
    expect(worldBySlugs('sunset-valley', 'glm-5-3-flash')?.model.name).toBe('GLM-5.3-Flash');
    expect(worldBySlugs('sunset-valley', 'nope')).toBeUndefined();
    expect(sceneBySlug('sunset-valley')?.worlds.length).toBe(4);
  });

  it('wraps neighbours around', () => {
    const catalog = catalogOf('a', 'b', 'c');
    expect(neighbours('s', 'a', catalog).prev?.model.slug).toBe('c');
    expect(neighbours('s', 'a', catalog).next?.model.slug).toBe('b');
    expect(neighbours('s', 'c', catalog).next?.model.slug).toBe('a');
  });

  it('has no neighbours for a single world', () => {
    expect(neighbours('s', 'a', catalogOf('a'))).toEqual({ prev: null, next: null });
  });
});
