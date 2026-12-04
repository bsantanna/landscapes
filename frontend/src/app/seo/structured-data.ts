// schema.org JSON-LD for each page type, so search engines can show rich results
// (video results for worlds, breadcrumbs under every deep page).
import type { CatalogScene, CatalogWorld } from '../content/types';
import { AUTHOR, SITE_ORIGIN } from '../site-config';

export type JsonLd = Record<string, unknown>;

const url = (path: string) => SITE_ORIGIN + path;

export function website(description: string): JsonLd {
  return { '@type': 'WebSite', name: 'landscapes', url: url('/'), description, inLanguage: 'en' };
}

/** Pairs of [name, site-absolute path], from the home page down to the current page. */
export function breadcrumbs(trail: [string, string][]): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(path) })),
  };
}

export function itemList(items: [string, string][]): JsonLd {
  return {
    '@type': 'ItemList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, url: url(path) })),
  };
}

export function video(world: CatalogWorld, scene: CatalogScene, description: string): JsonLd {
  return {
    '@type': 'VideoObject',
    name: `${world.model.name}: ${world.title} (${scene.title})`,
    description,
    thumbnailUrl: url(world.media.poster),
    contentUrl: url(world.media.video),
    uploadDate: world.summaryAt,
    inLanguage: 'en',
  };
}

export function person(): JsonLd {
  return { '@type': 'Person', name: AUTHOR.name, image: url(AUTHOR.avatar), sameAs: [AUTHOR.github, AUTHOR.x] };
}

export function profilePage(): JsonLd {
  return { '@type': 'ProfilePage', url: url('/about/'), mainEntity: person() };
}

/** The page's JSON-LD as one script body; "<" is escaped so the data can never close the script. */
export function serialize(graph: JsonLd[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}
