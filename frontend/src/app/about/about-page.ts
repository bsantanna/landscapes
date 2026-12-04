import { Component, DOCUMENT, afterNextRender, inject, signal } from '@angular/core';
import { CATALOG, coverWorld } from '../content/catalog';
import type { ModelInfo } from '../content/types';
import { ModelAvatar } from '../shared/model-avatar';
import { Seo } from '../seo/seo';
import { profilePage } from '../seo/structured-data';
import { AGENT_LAB_URL, AUTHOR, HARNESS, HARNESS_URL, RECIPES_URL, SITE_ORIGIN, TENSORFOLD_URL, WORLD_TASTE_URL } from '../site-config';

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
  protected readonly tensorfoldUrl = TENSORFOLD_URL;
  protected readonly agentLabUrl = AGENT_LAB_URL;
  /** The self-hosted cloud services around the local models. */
  protected readonly cloud = [
    { name: 'Langfuse', url: 'https://langfuse.com', role: $localize`Statistics: every session's time, tokens and calls.` },
    { name: 'LiteLLM', url: 'https://www.litellm.ai', role: $localize`API gateway, with token keys for access.` },
    { name: 'Terraform', url: 'https://www.terraform.io', role: $localize`Sets up the cloud resources.` },
  ];
  protected readonly worldTasteUrl = WORLD_TASTE_URL;
  /** Every model with a world on the site, in name order. */
  protected readonly models: ModelInfo[] = [
    ...new Map(CATALOG.scenes.flatMap((s) => s.worlds.map((w) => [w.model.id, w.model] as const))).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));

  /** Sent to maker sites as `ref`: the canonical URL in the prerendered HTML, then the page's real location once in the browser. */
  private readonly ref = signal(`${SITE_ORIGIN}/about/`);
  private readonly document = inject(DOCUMENT);

  /** The recipe's repository name, e.g. `Inkling-2-Small-DGX-Sparks`. */
  protected recipeName(model: ModelInfo): string {
    return model.recipe.split('/').pop() ?? model.recipe;
  }

  protected makerHref(model: ModelInfo): string {
    const url = new URL(model.makerUrl);
    url.searchParams.set('ref', this.ref());
    return url.toString();
  }

  constructor() {
    afterNextRender(() => this.ref.set(this.document.location.href));
    const first = CATALOG.scenes[0];
    inject(Seo).setPageMeta({
      title: 'About',
      description:
        'Who makes landscapes, how the local LLM 3D coding benchmark runs, and credits for the harness, the inference recipes and the world-taste skill.',
      image: first ? coverWorld(first).media.poster : '/apple-touch-icon.png',
      path: '/about/',
      jsonLd: [profilePage()],
    });
  }
}
