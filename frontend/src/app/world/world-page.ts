import { Component, computed, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { modelLink, neighbours, sceneBySlug, worldBySlugs, worldLink } from '../content/catalog';
import type { CatalogWorld, Figures } from '../content/types';
import { cachedShare, formatDate, formatDuration, formatTokens, totalTokens } from '../shared/format';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { worldText } from '../seo/seo-text';
import { breadcrumbs, video } from '../seo/structured-data';
import { HARNESS } from '../site-config';
import { SessionTimeline } from './session-timeline';
import { WEBGPU_CHECK } from './webgpu';

const SKIP_ENTER_KEY = 'landscapes.skipEnterInfo';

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
  private readonly enterDialog = viewChild<ElementRef<HTMLDialogElement>>('enter');
  protected readonly skipEnter = signal(false);

  protected readonly sceneData = computed(() => sceneBySlug(this.scene()));
  protected readonly world = computed(() => worldBySlugs(this.scene(), this.model()));
  protected readonly near = computed(() => neighbours(this.scene(), this.model()));
  protected readonly others = computed(() => (this.sceneData()?.worlds ?? []).filter((w) => w !== this.world()));
  /** 'video' or a camera name. */
  protected readonly tab = signal('video');
  protected readonly webgpu = signal(inject(WEBGPU_CHECK)());
  protected readonly link = worldLink;
  protected readonly modelLink = modelLink;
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
      const text = worldText(world, scene);
      const path = `/scenes/${scene.slug}/${world.model.slug}/`;
      this.seo.setPageMeta({
        ...text,
        image: world.media.poster,
        path,
        jsonLd: [
          video(world, scene, text.description),
          breadcrumbs([['Scenes', '/'], [scene.title, `/scenes/${scene.slug}/`], [world.model.name, path]]),
        ],
      });
    });
  }

  /** Opens the usage notes, or the world itself once the visitor chose "Do not show again". */
  protected showEnter(url: string): void {
    let skip = false;
    try {
      skip = localStorage.getItem(SKIP_ENTER_KEY) === '1';
    } catch {
      // Storage blocked: the notes show every time.
    }
    if (skip) window.open(url, '_blank', 'noopener');
    else this.enterDialog()?.nativeElement.showModal();
  }

  protected confirmEnter(): void {
    if (this.skipEnter()) {
      try {
        localStorage.setItem(SKIP_ENTER_KEY, '1');
      } catch {
        // Storage blocked: the notes show again next time.
      }
    }
    this.closeEnter();
  }

  protected closeEnter(): void {
    this.enterDialog()?.nativeElement.close();
  }

  /** A click on the backdrop (the dialog element itself, outside its panel) closes it. */
  protected onEnterClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeEnter();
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
