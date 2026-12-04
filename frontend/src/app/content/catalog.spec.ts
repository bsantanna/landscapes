import { describe, expect, it } from 'vitest';
import { CATALOG, modelSummaries, modelSummaryBySlug, neighbours, sceneBySlug, worldBySlugs } from './catalog';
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
    expect(CATALOG.scenes[0].worlds.length).toBe(4);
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

  it('summarises each model across scenes, fastest median first', () => {
    const run = (slug: string, wallMs: number, adjustments: number, startedAt: string) =>
      ({
        model: { slug, name: slug },
        startedAt,
        figures: { wallMs, input: 10, cached: 0, output: 5, outputTps: wallMs / 1000 },
        adjustments: Array(adjustments).fill({}),
      }) as unknown as Catalog['scenes'][0]['worlds'][0];
    const catalog = {
      scenes: [
        { worlds: [run('slow', 9000, 1, '2026-01-01'), run('quick', 1000, 0, '2026-01-01')] },
        { worlds: [run('slow', 7000, 0, '2026-02-01'), run('quick', 3000, 2, '2026-02-01')] },
      ],
    } as unknown as Catalog;
    const [quick, slow] = modelSummaries(catalog);
    expect(quick.model.slug).toBe('quick');
    expect(quick.medianWallMs).toBe(2000);
    expect(quick.medianTokens).toBe(15);
    expect(quick.adjustments).toBe(2);
    expect(quick.cleanWorlds).toBe(1);
    expect(slow.worlds.map((w) => w.startedAt)).toEqual(['2026-02-01', '2026-01-01']);
    expect(modelSummaryBySlug('slow', catalog)?.medianWallMs).toBe(8000);
  });

  it('summarises every model of the real catalog', () => {
    const models = new Set(CATALOG.scenes.flatMap((s) => s.worlds.map((w) => w.model.slug)));
    expect(modelSummaries().map((s) => s.model.slug).sort()).toEqual([...models].sort());
  });
});
