import type { CatalogScene } from '../content/types';

export interface SceneMonth {
  /** "December 2026". */
  label: string;
  /** Newest first. */
  scenes: CatalogScene[];
}

/** When a scene was first made: its earliest world, so adding a model later never moves it. */
export const sceneStart = (scene: CatalogScene): string =>
  scene.worlds.map((w) => w.startedAt).sort()[0] ?? scene.updatedAt;

/** Scenes grouped by the month they were first made, newest month first. */
export function sceneMonths(scenes: CatalogScene[]): SceneMonth[] {
  const months = new Map<string, CatalogScene[]>();
  const sorted = [...scenes].sort((a, b) => sceneStart(b).localeCompare(sceneStart(a)));
  for (const scene of sorted) {
    const key = sceneStart(scene).slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), scene]);
  }
  return [...months].map(([key, list]) => ({
    label: new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    scenes: list,
  }));
}
