import { Component, inject } from '@angular/core';
import { CATALOG, coverWorld } from '../content/catalog';
import type { ModelInfo } from '../content/types';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { AUTHOR, HARNESS, HARNESS_URL, RECIPES_URL, WORLD_TASTE_URL } from '../site-config';

@Component({
  selector: 'app-about-page',
  imports: [ModelAvatar],
  templateUrl: './about-page.html',
})
export class AboutPage {
  protected readonly harness = HARNESS;
  protected readonly author = AUTHOR;
  protected readonly harnessUrl = HARNESS_URL;
  protected readonly recipesUrl = RECIPES_URL;
  protected readonly worldTasteUrl = WORLD_TASTE_URL;
  /** Every model with a world on the site, in name order. */
  protected readonly models: ModelInfo[] = [
    ...new Map(CATALOG.scenes.flatMap((s) => s.worlds.map((w) => [w.model.id, w.model] as const))).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));

  constructor() {
    const first = CATALOG.scenes[0];
    inject(Seo).setPageMeta({
      title: 'About',
      description: 'How the landscapes benchmark runs: the lab hardware behind each model, and acknowledgements for the harness, the inference recipes and the world-taste skill.',
      image: first ? coverWorld(first).media.poster : '/apple-touch-icon.png',
      path: '/about/',
    });
  }
}
