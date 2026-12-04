import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../seo/seo';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <section class="px-6 py-16">
      <h1 class="text-3xl font-semibold" i18n>Page not found</h1>
      <p class="mt-4 text-neutral-400">
        <a routerLink="/" class="text-brand hover:underline" i18n>Back to the scenes</a>
      </p>
    </section>
  `,
})
export class NotFoundPage {
  constructor() {
    inject(Seo).setPageMeta({
      title: 'Page not found',
      description: 'This page does not exist. Browse the scenes to compare local LLMs coding three.js worlds.',
      image: '/apple-touch-icon.png',
      path: '/404/',
      noindex: true,
    });
  }
}
