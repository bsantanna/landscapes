import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE_ORIGIN } from '../site-config';

export interface PageMeta {
  title: string;
  description: string;
  /** Site-absolute image path, e.g. /worlds/<id>/poster.webp. */
  image: string;
  /** Site-absolute page path ending with "/". */
  path: string;
}

@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  setPageMeta(page: PageMeta): void {
    const fullTitle = page.title === 'landscapes' ? page.title : `${page.title} · landscapes`;
    this.title.setTitle(fullTitle);
    const tags: ['name' | 'property', string, string][] = [
      ['name', 'description', page.description],
      ['property', 'og:title', fullTitle],
      ['property', 'og:description', page.description],
      ['property', 'og:image', SITE_ORIGIN + page.image],
      ['property', 'og:url', SITE_ORIGIN + page.path],
      ['property', 'og:type', 'website'],
      ['property', 'og:site_name', 'landscapes'],
      ['name', 'twitter:card', 'summary_large_image'],
    ];
    for (const [attribute, key, content] of tags) this.meta.updateTag({ [attribute]: key, content });
    let canonical = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = SITE_ORIGIN + page.path;
  }
}
