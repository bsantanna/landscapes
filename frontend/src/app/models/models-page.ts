import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATALOG, modelLink, modelSummaries } from '../content/catalog';
import { formatDuration, formatTokens } from '../shared/format';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { modelsText } from '../seo/seo-text';
import { breadcrumbs, itemList } from '../seo/structured-data';

/** The leaderboard: every model's results across all scenes, in one crawlable table. */
@Component({
  selector: 'app-models-page',
  imports: [RouterLink, ModelAvatar],
  templateUrl: './models-page.html',
})
export class ModelsPage {
  protected readonly summaries = modelSummaries();
  protected readonly scenes = CATALOG.scenes.length;
  protected readonly link = modelLink;
  protected readonly f = { duration: formatDuration, tokens: formatTokens, tps: Math.round };

  constructor() {
    const first = this.summaries[0];
    inject(Seo).setPageMeta({
      ...modelsText(this.summaries),
      image: first ? first.worlds[0].media.poster : '/apple-touch-icon.png',
      path: '/models/',
      jsonLd: [
        breadcrumbs([['Scenes', '/'], ['Models', '/models/']]),
        itemList(this.summaries.map((s) => [s.model.name, `/models/${s.model.slug}/`])),
      ],
    });
  }
}
