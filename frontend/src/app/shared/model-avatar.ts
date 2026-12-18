import { Component, computed, input } from '@angular/core';
import type { ModelInfo } from '../content/types';

/** The model maker's logo on a light disc, ringed in the model's colour. */
@Component({
  selector: 'app-model-avatar',
  template: `<span
    class="grid place-items-center rounded-full bg-[#f4f4f5] ring-2"
    [style.--tw-ring-color]="model().color"
    [style.width.px]="size()"
    [style.height.px]="size()"
    [attr.title]="title()"
    ><img [src]="model().logo" [alt]="title()" class="h-[64%] w-[64%]" width="24" height="24" /></span
  >`,
  // h-fit: never stretched by a flex parent, or the dark ring becomes a tall pill over its neighbours.
  host: { class: 'inline-flex h-fit shrink-0 rounded-full ring-2 ring-[#0f0f10]' },
})
export class ModelAvatar {
  readonly model = input.required<ModelInfo>();
  readonly size = input(28);
  protected readonly title = computed(() => `${this.model().name} · ${this.model().maker}`);
}
