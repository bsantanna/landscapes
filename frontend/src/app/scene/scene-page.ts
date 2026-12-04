import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { coverWorld, sceneBySlug } from '../content/catalog';
import { HARNESS } from '../site-config';
import { formatDate, formatDuration } from '../shared/format';
import { prefersReducedMotion } from '../shared/hover-video';
import { Seo } from '../seo/seo';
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
  protected readonly sort = signal<WorldSort>('newest');
  protected readonly noAdjustments = signal(false);
  protected readonly family = signal<string | null>(null);
  protected readonly camera = signal('hero');
  protected readonly harness = HARNESS;
  protected readonly autoplay = typeof window !== 'undefined' && !prefersReducedMotion();

  protected readonly worlds = computed(() =>
    filterWorlds(this.data()?.worlds ?? [], { sort: this.sort(), noAdjustments: this.noAdjustments(), family: this.family() }),
  );
  protected readonly families = computed(() => [...new Set((this.data()?.worlds ?? []).map((w) => w.model.family))].sort());
  protected readonly cameras = computed(() => camerasOf(this.data()?.worlds ?? []));
  protected readonly stats = computed(() => {
    const worlds = this.data()?.worlds ?? [];
    const walls = worlds.map((w) => w.figures.wallMs);
    const dates = worlds.map((w) => w.startedAt).sort();
    const from = formatDate(dates[0] ?? ''), to = formatDate(dates.at(-1) ?? '');
    return {
      models: worlds.length,
      wall: `${formatDuration(Math.min(...walls))} – ${formatDuration(Math.max(...walls))}`,
      dates: from === to ? from : `${from} – ${to}`,
    };
  });
  protected readonly sorts: { id: WorldSort; label: string }[] = [
    { id: 'newest', label: $localize`Newest` },
    { id: 'fastest', label: $localize`Fastest` },
    { id: 'fewest-tokens', label: $localize`Fewest tokens` },
  ];

  constructor() {
    effect(() => {
      const scene = this.data();
      if (!scene) {
        this.router.navigateByUrl('/404', { skipLocationChange: true });
        return;
      }
      this.seo.setPageMeta({
        title: scene.title,
        description: `${scene.description} Built by ${scene.worlds.length} local models from the same prompt.`,
        image: coverWorld(scene).media.poster,
        path: `/scenes/${scene.slug}/`,
      });
    });
  }

  protected chip(on: boolean): string {
    return on ? 'bg-neutral-100 font-semibold text-[#0f0f10]' : 'bg-[#272727] text-neutral-200 hover:bg-[#3a3a3a]';
  }
}
