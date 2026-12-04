import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="border-b border-white/5">
      <div class="mx-auto flex max-w-[1600px] items-center gap-6 px-4 py-3 sm:px-6">
        <a routerLink="/" class="flex items-center gap-2 text-xl font-extrabold tracking-tight" aria-label="landscapes, home">
          <svg viewBox="0 0 24 24" class="h-6 w-6" aria-hidden="true">
            <path d="M2 19 9 8l4 6 3-4 6 9z" fill="#31bbac" />
            <circle cx="17" cy="6" r="2.2" fill="#bdd646" />
          </svg>
          <span>land<span class="text-brand">scapes</span></span>
        </a>
        <nav class="flex gap-5 text-sm">
          <a routerLink="/" routerLinkActive="text-neutral-50" [routerLinkActiveOptions]="{ exact: true }" class="text-white hover:text-brand-lime" i18n>Scenes</a>
          <a routerLink="/models" routerLinkActive="text-neutral-50" class="text-white hover:text-brand-lime" i18n>Models</a>
          <a routerLink="/about" routerLinkActive="text-neutral-50" class="text-white hover:text-brand-lime" i18n>About</a>
        </nav>
        <p class="ml-auto hidden text-xs text-white sm:block" i18n><span class="text-brand">Local </span><span class="text-brand-lime">AI</span> models · making worlds</p>
      </div>
    </header>
  `,
})
export class SiteHeader {}
