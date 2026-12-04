import { Component, DOCUMENT, ElementRef, Injector, afterNextRender, effect, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type ConsentChoice, CookieConsent } from './cookie-consent';

/**
 * Asks for analytics consent on the first visit. Accept and Reject are equally prominent.
 * Browser-only, fixed at the bottom of the viewport, and never blocks the page.
 */
@Component({
  selector: 'app-consent-banner',
  imports: [RouterLink],
  template: `
    @if (consent.bannerOpen()) {
      <div
        role="region"
        aria-label="Cookie consent"
        i18n-aria-label
        class="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-white/10 bg-[#181818] px-5 py-4 text-sm text-neutral-200 shadow-2xl shadow-black/60"
      >
        <p class="flex-[1_1_320px] leading-relaxed">
          <span i18n>We'd like to use analytics cookies to understand how the gallery is used. Analytics runs only if you accept.</span>
          <a routerLink="/privacy" class="ms-1 underline underline-offset-[3px] hover:text-white" i18n>Learn more</a>
        </p>
        <div class="flex flex-[1_0_auto] justify-end gap-3">
          <button
            #first
            type="button"
            class="min-h-11 flex-1 cursor-pointer rounded-full bg-neutral-100 px-5 font-semibold text-neutral-950 hover:bg-white sm:flex-none"
            (click)="decide('rejected')"
            i18n
          >Reject all</button>
          <button
            type="button"
            class="min-h-11 flex-1 cursor-pointer rounded-full bg-[#7cf0b0] px-5 font-semibold text-neutral-950 hover:bg-[#9df5c6] sm:flex-none"
            (click)="decide('accepted')"
            i18n
          >Accept</button>
        </div>
      </div>
    }
  `,
})
export class ConsentBanner {
  protected readonly consent = inject(CookieConsent);
  private readonly document = inject(DOCUMENT);
  private readonly first = viewChild<ElementRef<HTMLButtonElement>>('first');
  /** The control that reopened the banner ("Cookie settings"), to return focus to. */
  private returnFocus: HTMLElement | null = null;

  constructor() {
    const injector = inject(Injector);
    afterNextRender(() => {
      this.consent.restore();
      // When reopened, move focus into the banner; the first-visit banner does not steal focus.
      let firstVisit = this.consent.bannerOpen();
      effect(
        () => {
          const first = this.first();
          if (!this.consent.bannerOpen()) {
            firstVisit = false;
          } else if (first && !firstVisit) {
            const active = this.document.activeElement;
            this.returnFocus = active instanceof HTMLElement ? active : null;
            first.nativeElement.focus();
          }
        },
        { injector },
      );
    });
  }

  protected decide(choice: ConsentChoice): void {
    this.consent.decide(choice);
    this.returnFocus?.focus();
    this.returnFocus = null;
  }
}
