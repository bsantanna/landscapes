import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATALOG, coverWorld } from '../content/catalog';
import type { CatalogScene } from '../content/types';
import { formatDate } from '../shared/format';
import { HoverVideo } from '../shared/hover-video';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { homeText } from '../seo/seo-text';
import { sceneMonths } from './scene-months';
import { itemList, website } from '../seo/structured-data';

@Component({
  selector: 'app-scenes-page',
  imports: [RouterLink, HoverVideo, ModelAvatar],
  templateUrl: './scenes-page.html',
})
export class ScenesPage {
  /** Newest first (content:build sorts them). */
  protected readonly scenes = CATALOG.scenes;
  /** One carousel per month, newest month first. */
  protected readonly months = sceneMonths(CATALOG.scenes);
  protected readonly cover = coverWorld;
  protected readonly formatDate = formatDate;

  constructor() {
    const first = CATALOG.scenes[0];
    const text = homeText(CATALOG.scenes);
    inject(Seo).setPageMeta({
      ...text,
      image: first ? coverWorld(first).media.poster : '/favicon.ico',
      path: '/',
      jsonLd: [website(text.description), itemList(CATALOG.scenes.map((s) => [s.title, `/scenes/${s.slug}/`]))],
    });
  }

  protected models(scene: CatalogScene) {
    return scene.worlds.map((w) => w.model);
  }
}
