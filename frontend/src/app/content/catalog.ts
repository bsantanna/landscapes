import catalogJson from '../../../generated/catalog.json';
import type { Catalog, CatalogScene, CatalogWorld } from './types';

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
