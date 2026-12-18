import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { coverWorld, sceneBySlug } from '../content/catalog';
import { HARNESS } from '../site-config';
import { prefersReducedMotion } from '../shared/hover-video';
import { Seo } from '../seo/seo';
import { sceneText } from '../seo/seo-text';
import { breadcrumbs, itemList } from '../seo/structured-data';
import { camerasOf, filterWorlds, type WorldSort } from './scene-filters';
import { WorldCard } from './world-card';

@Component({
  selector: 'app-scene-page',
  imports: [RouterLink, WorldCard],
  templateUrl: './scene-page.html',
})
export class ScenePage {
  /** Route parameter. */
  readonly scene = input.required<string>();
  private readonly seo = inject(Seo);
  private readonly router = inject(Router);

  protected readonly data = computed(() => sceneBySlug(this.scene()));
  protected readonly cover = computed(() => {
    const scene = this.data();
    return scene ? coverWorld(scene) : null;
  });
  /** The sort the visitor picked; until then, Featured on a scene with a curated order, else Newest. */
  protected readonly picked = signal<WorldSort | null>(null);
  protected readonly sort = computed<WorldSort>(() => this.picked() ?? (this.data()?.order ? 'featured' : 'newest'));
  protected readonly noAdjustments = signal(false);
  protected readonly family = signal<string | null>(null);
  protected readonly camera = signal('hero');
  protected readonly harness = HARNESS;
  protected readonly autoplay = typeof window !== 'undefined' && !prefersReducedMotion();

  protected readonly worlds = computed(() =>
    filterWorlds(this.data()?.worlds ?? [], {
      sort: this.sort(),
      noAdjustments: this.noAdjustments(),
      family: this.family(),
      order: this.data()?.order,
    }),
  );
  protected readonly families = computed(() => [...new Set((this.data()?.worlds ?? []).map((w) => w.model.family))].sort());
  protected readonly cameras = computed(() => camerasOf(this.data()?.worlds ?? []));
  protected readonly sorts = computed(() => [
    ...(this.data()?.order ? [{ id: 'featured' as const, label: $localize`Featured` }] : []),
    { id: 'newest' as const, label: $localize`Newest` },
    { id: 'fastest' as const, label: $localize`Fastest` },
    { id: 'fewest-tokens' as const, label: $localize`Fewest tokens` },
  ]);

  constructor() {
    effect(() => {
      const scene = this.data();
      if (!scene) {
        this.router.navigateByUrl('/404', { skipLocationChange: true });
        return;
      }
      const path = `/scenes/${scene.slug}/`;
      this.seo.setPageMeta({
        ...sceneText(scene),
        image: coverWorld(scene).media.poster,
        path,
        jsonLd: [
          breadcrumbs([['Scenes', '/'], [scene.title, path]]),
          itemList(scene.worlds.map((w) => [`${w.model.name}: ${w.title}`, `${path}${w.model.slug}/`])),
        ],
      });
    });
  }

  protected chip(on: boolean): string {
    return on ? 'bg-neutral-100 font-semibold text-[#0f0f10]' : 'bg-[#272727] text-neutral-200 hover:bg-[#3a3a3a]';
  }
}
