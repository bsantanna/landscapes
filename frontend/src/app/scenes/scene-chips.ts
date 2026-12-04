import type { CatalogScene } from '../content/types';

export type SceneChip =
  | { kind: 'all' }
  | { kind: 'newest' }
  | { kind: 'most-models' }
  | { kind: 'tag'; value: string }
  | { kind: 'skill'; value: string };

export const chipKey = (chip: SceneChip): string => ('value' in chip ? `${chip.kind}:${chip.value}` : chip.kind);

export function chipsFor(scenes: CatalogScene[]): SceneChip[] {
  const tags = [...new Set(scenes.flatMap((s) => s.tags))].sort();
  const skills = [...new Set(scenes.map((s) => s.skill))].sort();
  return [
    { kind: 'all' },
    { kind: 'newest' },
    { kind: 'most-models' },
    ...tags.map((value): SceneChip => ({ kind: 'tag', value })),
    ...skills.map((value): SceneChip => ({ kind: 'skill', value })),
  ];
}

/** Pure: the scenes a chip shows, in order. Scenes arrive newest first. */
export function filterScenes(scenes: CatalogScene[], chip: SceneChip): CatalogScene[] {
  switch (chip.kind) {
    case 'all':
    case 'newest':
      return [...scenes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    case 'most-models':
      return [...scenes].sort((a, b) => b.worlds.length - a.worlds.length || b.updatedAt.localeCompare(a.updatedAt));
    case 'tag':
      return scenes.filter((s) => s.tags.includes(chip.value));
    case 'skill':
      return scenes.filter((s) => s.skill === chip.value);
  }
}
