import { describe, expect, it } from 'vitest';
import type { CatalogWorld } from '../content/types';
import { camerasOf, filterWorlds, stillFor } from './scene-filters';

const world = (id: string, wallMs: number, tokens: number, family: string, adjustments = 0, startedAt = '2026-12-01') =>
  ({
    sessionId: id,
    startedAt,
    figures: { wallMs, input: tokens, cached: 0, output: 0 },
    model: { family },
    adjustments: Array(adjustments).fill({}),
    media: { poster: `/p/${id}`, stills: { hero: `/h/${id}`, ...(id === 'a' ? { lake: '/l/a' } : {}) } },
  }) as unknown as CatalogWorld;
const worlds = [world('a', 300, 10, 'GLM', 1, '2026-12-03'), world('b', 100, 30, 'Qwen'), world('c', 200, 20, 'GLM')];
const ids = (ws: CatalogWorld[]) => ws.map((w) => w.sessionId);
const base = { sort: 'newest' as const, noAdjustments: false, family: null };

describe('scene filters', () => {
  it('sorts fastest by wall time', () => expect(ids(filterWorlds(worlds, { ...base, sort: 'fastest' }))).toEqual(['b', 'c', 'a']));
  it('sorts by fewest total tokens', () =>
    expect(ids(filterWorlds(worlds, { ...base, sort: 'fewest-tokens' }))).toEqual(['a', 'c', 'b']));
  it('sorts featured by the curated order of model slugs, the unlisted after them newest first', () => {
    const slugged = worlds.map((w, i) => ({ ...w, model: { ...w.model, slug: ['ma', 'mb', 'mc'][i] } }) as CatalogWorld);
    expect(ids(filterWorlds(slugged, { ...base, sort: 'featured', order: ['mc', 'ma', 'mb'] }))).toEqual(['c', 'a', 'b']);
    expect(ids(filterWorlds(slugged, { ...base, sort: 'featured', order: ['mb'] }))).toEqual(['b', 'a', 'c']);
  });
  it('drops worlds with adjustments', () => expect(ids(filterWorlds(worlds, { ...base, noAdjustments: true }))).toEqual(['b', 'c']));
  it('filters by family', () => expect(ids(filterWorlds(worlds, { ...base, family: 'GLM' }))).toEqual(['a', 'c']));
  it('falls back to the poster for a missing camera', () => {
    expect(stillFor(worlds[0], 'lake')).toBe('/l/a');
    expect(stillFor(worlds[1], 'lake')).toBe('/p/b');
  });
  it('lists cameras hero first', () => expect(camerasOf(worlds)).toEqual(['hero', 'lake']));
});
