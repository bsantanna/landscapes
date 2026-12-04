import { describe, expect, it } from 'vitest';
import type { CatalogScene } from '../content/types';
import { sceneMonths } from './scene-months';

const scene = (slug: string, ...startedAt: string[]) =>
  ({ slug, updatedAt: startedAt.at(-1), worlds: startedAt.map((s) => ({ startedAt: s })) }) as unknown as CatalogScene;

describe('sceneMonths', () => {
  it('stacks months newest first, scenes newest first within a month', () => {
    const months = sceneMonths([
      scene('nov', '2026-11-20T10:00:00Z'),
      scene('dec-early', '2026-12-01T10:00:00Z'),
      scene('dec-late', '2026-12-15T10:00:00Z'),
      scene('jan', '2027-01-02T10:00:00Z'),
    ]);
    expect(months.map((m) => m.label)).toEqual(['January 2027', 'December 2026', 'November 2026']);
    expect(months[1].scenes.map((s) => s.slug)).toEqual(['dec-late', 'dec-early']);
  });

  it('files a scene under the month of its first world, even when models are added later', () => {
    const [month] = sceneMonths([scene('s', '2026-11-30T23:00:00Z', '2027-02-01T10:00:00Z')]);
    expect(month.label).toBe('November 2026');
  });
});
