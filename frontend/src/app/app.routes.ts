import { Routes } from '@angular/router';

const notFoundPage = () => import('./not-found/not-found-page').then((m) => m.NotFoundPage);

export const routes: Routes = [
  { path: '', loadComponent: () => import('./scenes/scenes-page').then((m) => m.ScenesPage) },
  { path: 'about', loadComponent: () => import('./about/about-page').then((m) => m.AboutPage) },
  { path: 'privacy', loadComponent: () => import('./legal/privacy-page').then((m) => m.PrivacyPage) },
  { path: 'terms', loadComponent: () => import('./legal/terms-page').then((m) => m.TermsPage) },
  { path: 'scenes/:scene', loadComponent: () => import('./scene/scene-page').then((m) => m.ScenePage) },
  {
    path: 'scenes/:scene/:model',
    loadComponent: () => import('./world/world-page').then((m) => m.WorldPage),
  },
  // Pre-rendered as the root 404.html (see scripts/postbuild.ts).
  { path: '404', loadComponent: notFoundPage },
  { path: '**', loadComponent: notFoundPage },
];
