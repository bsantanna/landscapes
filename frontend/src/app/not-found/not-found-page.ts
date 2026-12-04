import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <section class="px-6 py-16">
      <h1 class="text-3xl font-semibold" i18n>Page not found</h1>
      <p class="mt-4 text-neutral-400">
        <a routerLink="/" class="text-[#7cf0b0] hover:underline" i18n>Back to the scenes</a>
      </p>
    </section>
  `,
})
export class NotFoundPage {}
