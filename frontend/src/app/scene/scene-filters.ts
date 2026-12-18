import type { CatalogWorld } from '../content/types';
import { totalTokens } from '../shared/format';

export type WorldSort = 'featured' | 'newest' | 'fastest' | 'fewest-tokens';

export function filterWorlds(
  worlds: CatalogWorld[],
  opts: { sort: WorldSort; noAdjustments: boolean; family: string | null; order?: string[] },
): CatalogWorld[] {
  const kept = worlds.filter(
    (w) => (!opts.noAdjustments || w.adjustments.length === 0) && (opts.family === null || w.model.family === opts.family),
  );
  const newest = (a: CatalogWorld, b: CatalogWorld) => b.startedAt.localeCompare(a.startedAt);
  // A slug's place in the curated order; unlisted worlds go after the listed ones.
  const rank = (w: CatalogWorld) => {
    const i = opts.order?.indexOf(w.model.slug) ?? -1;
    return i === -1 ? Infinity : i;
  };
  const by: Record<WorldSort, (a: CatalogWorld, b: CatalogWorld) => number> = {
    featured: (a, b) => rank(a) - rank(b) || newest(a, b),
    newest,
    fastest: (a, b) => a.figures.wallMs - b.figures.wallMs,
    'fewest-tokens': (a, b) => totalTokens(a.figures) - totalTokens(b.figures),
  };
  return [...kept].sort(by[opts.sort]);
}

/** The still of a camera, falling back to the poster when this world has no such camera. */
export const stillFor = (world: CatalogWorld, camera: string): string => world.media.stills[camera] ?? world.media.poster;

/** Union of the scene's cameras, hero first, then by how many worlds have them. */
export function camerasOf(worlds: CatalogWorld[]): string[] {
  const counts = new Map<string, number>();
  for (const w of worlds) for (const c of Object.keys(w.media.stills)) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts]
    .sort(([a, na], [b, nb]) => (a === 'hero' ? -1 : b === 'hero' ? 1 : nb - na || a.localeCompare(b)))
    .map(([c]) => c);
}
