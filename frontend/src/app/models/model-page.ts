import { Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { modelSummaryBySlug, sceneBySlug } from '../content/catalog';
import { WorldCard } from '../scene/world-card';
import { formatDuration, formatTokens } from '../shared/format';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { modelText } from '../seo/seo-text';
import { breadcrumbs, itemList } from '../seo/structured-data';

/** One model's results across every scene, built from the catalog. */
@Component({
  selector: 'app-model-page',
  imports: [RouterLink, ModelAvatar, WorldCard],
  templateUrl: './model-page.html',
})
export class ModelPage {
  /** Route parameter. */
  readonly model = input.required<string>();
  private readonly seo = inject(Seo);
  private readonly router = inject(Router);

  protected readonly summary = computed(() => modelSummaryBySlug(this.model()));
  protected readonly f = { duration: formatDuration, tokens: formatTokens, tps: Math.round };
  protected sceneTitle = (slug: string) => sceneBySlug(slug)?.title ?? slug;

  constructor() {
    effect(() => {
      const summary = this.summary();
      if (!summary) {
        this.router.navigateByUrl('/404', { skipLocationChange: true });
        return;
      }
      const path = `/models/${summary.model.slug}/`;
      this.seo.setPageMeta({
        ...modelText(summary),
        image: summary.worlds[0].media.poster,
        path,
        jsonLd: [
          breadcrumbs([['Scenes', '/'], ['Models', '/models/'], [summary.model.name, path]]),
          itemList(summary.worlds.map((w) => [`${w.title} (${this.sceneTitle(w.sceneSlug)})`, `/scenes/${w.sceneSlug}/${w.model.slug}/`])),
        ],
      });
    });
  }
}
