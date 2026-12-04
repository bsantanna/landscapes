import catalogJson from '../../../generated/catalog.json';
import { totalTokens } from '../shared/format';
import type { Catalog, CatalogScene, CatalogWorld, ModelInfo } from './types';

/** Built by `npm run content:build` before every build. */
export const CATALOG = catalogJson as unknown as Catalog;

export function sceneBySlug(slug: string, catalog: Catalog = CATALOG): CatalogScene | undefined {
  return catalog.scenes.find((scene) => scene.slug === slug);
}

export function worldBySlugs(scene: string, model: string, catalog: Catalog = CATALOG): CatalogWorld | undefined {
  return sceneBySlug(scene, catalog)?.worlds.find((world) => world.model.slug === model);
}

/** The worlds before and after this one in its scene, wrapping around; null when it is alone. */
export function neighbours(
  scene: string,
  model: string,
  catalog: Catalog = CATALOG,
): { prev: CatalogWorld | null; next: CatalogWorld | null } {
  const worlds = sceneBySlug(scene, catalog)?.worlds ?? [];
  const index = worlds.findIndex((world) => world.model.slug === model);
  if (index === -1 || worlds.length < 2) return { prev: null, next: null };
  return {
    prev: worlds[(index - 1 + worlds.length) % worlds.length],
    next: worlds[(index + 1) % worlds.length],
  };
}

/** The scene's cover world (curated in scenes.json), else its newest. */
export function coverWorld(scene: CatalogScene): CatalogWorld {
  return scene.worlds.find((world) => world.sessionId === scene.cover) ?? scene.worlds[0];
}

export const worldLink = (world: CatalogWorld) => ['/scenes', world.sceneSlug, world.model.slug];

/** One model's results across every scene, for the leaderboard and its own page. */
export interface ModelSummary {
  model: ModelInfo;
  /** Newest first. */
  worlds: CatalogWorld[];
  medianWallMs: number;
  medianTokens: number;
  medianTps: number;
  /** Human adjustments over all its worlds. */
  adjustments: number;
  /** Worlds that needed no human adjustment. */
  cleanWorlds: number;
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Every model in the catalog, fastest median wall time first. */
export function modelSummaries(catalog: Catalog = CATALOG): ModelSummary[] {
  const bySlug = new Map<string, CatalogWorld[]>();
  for (const world of catalog.scenes.flatMap((scene) => scene.worlds)) {
    bySlug.set(world.model.slug, [...(bySlug.get(world.model.slug) ?? []), world]);
  }
  return [...bySlug.values()]
    .map((worlds) => {
      const sorted = [...worlds].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      return {
        model: sorted[0].model,
        worlds: sorted,
        medianWallMs: median(worlds.map((w) => w.figures.wallMs)),
        medianTokens: median(worlds.map((w) => totalTokens(w.figures))),
        medianTps: median(worlds.map((w) => w.figures.outputTps)),
        adjustments: worlds.reduce((sum, w) => sum + w.adjustments.length, 0),
        cleanWorlds: worlds.filter((w) => w.adjustments.length === 0).length,
      };
    })
    .sort((a, b) => a.medianWallMs - b.medianWallMs);
}

export function modelSummaryBySlug(slug: string, catalog: Catalog = CATALOG): ModelSummary | undefined {
  return modelSummaries(catalog).find((summary) => summary.model.slug === slug);
}

export const modelLink = (model: ModelInfo) => ['/models', model.slug];
