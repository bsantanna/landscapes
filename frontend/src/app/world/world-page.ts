import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { neighbours, sceneBySlug, worldBySlugs, worldLink } from '../content/catalog';
import type { CatalogWorld, Figures } from '../content/types';
import { cachedShare, formatDate, formatDuration, formatTokens, totalTokens } from '../shared/format';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { HARNESS } from '../site-config';
import { SessionTimeline } from './session-timeline';
import { WEBGPU_CHECK } from './webgpu';

@Component({
  selector: 'app-world-page',
  imports: [RouterLink, ModelAvatar, SessionTimeline],
  templateUrl: './world-page.html',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class WorldPage {
  /** Route parameters. */
  readonly scene = input.required<string>();
  readonly model = input.required<string>();
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);

  protected readonly sceneData = computed(() => sceneBySlug(this.scene()));
  protected readonly world = computed(() => worldBySlugs(this.scene(), this.model()));
  protected readonly near = computed(() => neighbours(this.scene(), this.model()));
  protected readonly others = computed(() => (this.sceneData()?.worlds ?? []).filter((w) => w !== this.world()));
  /** 'video' or a camera name. */
  protected readonly tab = signal('video');
  protected readonly webgpu = signal(inject(WEBGPU_CHECK)());
  protected readonly link = worldLink;
  protected readonly harness = HARNESS;
  protected readonly f = {
    duration: formatDuration,
    tokens: formatTokens,
    total: totalTokens,
    date: formatDate,
    pct: (f: Figures) => `${Math.round(cachedShare(f) * 100)}%`,
    tps: (f: Figures) => Math.round(f.outputTps),
    ttft: (f: Figures) => (f.ttftMedianMs === null ? '—' : `${(f.ttftMedianMs / 1000).toFixed(1)} s`),
    tools: (f: Figures) => Object.entries(f.tools).sort(([, a], [, b]) => b - a),
  };

  constructor() {
    effect(() => {
      const world = this.world();
      const scene = this.sceneData();
      if (!world || !scene) {
        this.router.navigateByUrl('/404', { skipLocationChange: true });
        return;
      }
      this.tab.set('video');
      this.seo.setPageMeta({
        title: `${world.model.name} built ${scene.title}`,
        description: `${world.title}: ${formatDuration(world.figures.wallMs)}, ${formatTokens(totalTokens(world.figures))} tokens, ${world.adjustments.length} human adjustment(s). Watch it, then enter the live three.js world.`,
        image: world.media.poster,
        path: `/scenes/${scene.slug}/${world.model.slug}/`,
      });
    });
  }

  protected cameras(world: CatalogWorld): string[] {
    return Object.keys(world.media.stills);
  }

  protected onKey(event: KeyboardEvent): void {
    const target = event.target;
    if ((target instanceof Element && target.closest('input, textarea, select, video, [role="tab"], [contenteditable="true"]')) || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const { prev, next } = this.near();
    const to = event.key === 'ArrowRight' ? next : event.key === 'ArrowLeft' ? prev : null;
    if (to) {
      event.preventDefault();
      this.router.navigate(worldLink(to));
    }
  }
}
