import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE_ORIGIN } from '../site-config';
import { type JsonLd, serialize } from './structured-data';

export interface PageMeta {
  title: string;
  description: string;
  /** Site-absolute image path, e.g. /worlds/<id>/poster.webp. */
  image: string;
  /** Site-absolute page path ending with "/". */
  path: string;
  /** schema.org entities for this page (see structured-data.ts). */
  jsonLd?: JsonLd[];
  /** Keeps the page out of search results (the not-found page). */
  noindex?: boolean;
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
      ['name', 'twitter:creator', '@brnsantanna'],
    ];
    for (const [attribute, key, content] of tags) this.meta.updateTag({ [attribute]: key, content });
    if (page.noindex) this.meta.updateTag({ name: 'robots', content: 'noindex' });
    else this.meta.removeTag('name="robots"');
    this.setJsonLd(page.jsonLd ?? []);
    let canonical = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (page.noindex) {
      canonical?.remove();
      return;
    }
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = SITE_ORIGIN + page.path;
  }

  private setJsonLd(graph: JsonLd[]): void {
    let script = this.document.head.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
    if (!graph.length) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.document.createElement('script');
      script.type = 'application/ld+json';
      this.document.head.appendChild(script);
    }
    script.textContent = serialize(graph);
  }
}
