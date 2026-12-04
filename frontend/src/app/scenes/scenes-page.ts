import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATALOG, coverWorld } from '../content/catalog';
import type { CatalogScene } from '../content/types';
import { formatDate } from '../shared/format';
import { HoverVideo } from '../shared/hover-video';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { chipKey, chipsFor, filterScenes, type SceneChip } from './scene-chips';

@Component({
  selector: 'app-scenes-page',
  imports: [RouterLink, HoverVideo, ModelAvatar],
  templateUrl: './scenes-page.html',
})
export class ScenesPage {
  protected readonly chips = chipsFor(CATALOG.scenes);
  protected readonly active = signal<SceneChip>({ kind: 'all' });
  protected readonly scenes = computed(() => filterScenes(CATALOG.scenes, this.active()));
  protected readonly sceneLabel = `${CATALOG.scenes.length} ${CATALOG.scenes.length === 1 ? $localize`scene` : $localize`scenes`}`;
  protected readonly worldCount = CATALOG.scenes.reduce((n, s) => n + s.worlds.length, 0);
  protected readonly modelCount = new Set(CATALOG.scenes.flatMap((s) => s.worlds.map((w) => w.model.id))).size;
  protected readonly chipKey = chipKey;
  protected readonly cover = coverWorld;
  protected readonly formatDate = formatDate;

  constructor() {
    const first = CATALOG.scenes[0];
    inject(Seo).setPageMeta({
      title: 'landscapes',
      description:
        'Local LLMs build three.js worlds from the same prompt, with the same harness and skill. Watch each result, then enter the world.',
      image: first ? coverWorld(first).media.poster : '/favicon.ico',
      path: '/',
    });
  }

  protected chipLabel(chip: SceneChip): string {
    switch (chip.kind) {
      case 'all':
        return $localize`All`;
      case 'newest':
        return $localize`Newest`;
      case 'most-models':
        return $localize`Most models`;
      case 'tag':
        return chip.value;
      case 'skill':
        return `⚙ ${chip.value}`;
    }
  }

  protected models(scene: CatalogScene) {
    return scene.worlds.map((w) => w.model);
  }
}
