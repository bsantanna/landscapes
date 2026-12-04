import { RenderMode, ServerRoute } from '@angular/ssr';
import { CATALOG, modelSummaries } from './content/catalog';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'about', renderMode: RenderMode.Prerender },
  { path: 'privacy', renderMode: RenderMode.Prerender },
  { path: 'terms', renderMode: RenderMode.Prerender },
  { path: 'models', renderMode: RenderMode.Prerender },
  {
    path: 'models/:model',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => modelSummaries().map((s) => ({ model: s.model.slug })),
  },
  {
    path: 'scenes/:scene',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => CATALOG.scenes.map((s) => ({ scene: s.slug })),
  },
  {
    path: 'scenes/:scene/:model',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () =>
      CATALOG.scenes.flatMap((s) => s.worlds.map((w) => ({ scene: s.slug, model: w.model.slug }))),
  },
  { path: '404', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
