import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { worldLink } from '../content/catalog';
import type { CatalogWorld } from '../content/types';
import { formatDuration, formatTokens, totalTokens } from '../shared/format';
import { HoverVideo } from '../shared/hover-video';
import { ModelAvatar } from '../shared/model-avatar';
import { stillFor } from './scene-filters';

@Component({
  selector: 'app-world-card',
  imports: [RouterLink, HoverVideo, ModelAvatar],
  template: `
    @let w = world();
    <a
      [routerLink]="link()"
      class="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7cf0b0]"
      (pointerenter)="video.play()"
      (pointerleave)="video.stop()"
    >
      <div class="relative aspect-video overflow-hidden rounded-2xl bg-[#181818]" [style.view-transition-name]="'world-' + w.sessionId">
        <img [src]="image()" [alt]="w.title" loading="lazy" class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <video
          #video="appHoverVideo"
          appHoverVideo
          [src]="w.media.video"
          muted
          loop
          playsinline
          preload="none"
          class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          aria-hidden="true"
        ></video>
        @if (w.isNew) {
          <span class="absolute top-2 left-2 rounded-md bg-[#7cf0b0] px-1.5 py-0.5 text-[11px] font-bold text-[#0f0f10]" i18n>NEW</span>
        }
        <span class="absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-medium">{{ duration() }}</span>
      </div>
      <div class="flex gap-3 pt-3">
        <app-model-avatar [model]="w.model" [size]="34" />
        <div class="min-w-0">
          <h3 class="truncate text-[15px] leading-snug font-semibold">
            {{ w.model.name }}
            @if (w.adjustments.length) {
              <span class="ml-1 text-xs font-normal text-amber-300" title="Needed human adjustments" i18n-title>✎ {{ w.adjustments.length }}</span>
            }
          </h3>
          <p class="truncate text-sm text-neutral-300">{{ w.title }}</p>
          <p class="text-xs text-neutral-500">{{ duration() }} · {{ tokens() }} tok · {{ tps() }} tok/s</p>
        </div>
      </div>
    </a>
  `,
})
export class WorldCard {
  readonly world = input.required<CatalogWorld>();
  readonly camera = input('hero');
  protected readonly link = computed(() => worldLink(this.world()));
  protected readonly image = computed(() => stillFor(this.world(), this.camera()));
  protected readonly duration = computed(() => formatDuration(this.world().figures.wallMs));
  protected readonly tokens = computed(() => formatTokens(totalTokens(this.world().figures)));
  protected readonly tps = computed(() => Math.round(this.world().figures.outputTps));
}
