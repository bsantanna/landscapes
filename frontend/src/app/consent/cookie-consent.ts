import { Service, computed, signal } from '@angular/core';

export type ConsentChoice = 'accepted' | 'rejected';

const STORAGE_KEY = 'landscapes.consent';

/**
 * The visitor's analytics consent. Analytics must load only while `analyticsAllowed()` is true,
 * and stop when it turns false (the visitor can change their choice from the footer).
 */
@Service()
export class CookieConsent {
  /** Null while undecided, and before the stored choice is read in the browser. */
  readonly choice = signal<ConsentChoice | null>(null);
  readonly analyticsAllowed = computed(() => this.choice() === 'accepted');
  /** Shown on the first visit, and when reopened from "Cookie settings". */
  readonly bannerOpen = signal(false);

  /** Reads the stored choice. Browser-only: call after hydration. */
  restore(): void {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage blocked: the visitor is asked on every visit.
    }
    this.choice.set(stored === 'accepted' || stored === 'rejected' ? stored : null);
    this.bannerOpen.set(this.choice() === null);
  }

  decide(choice: ConsentChoice): void {
    this.choice.set(choice);
    this.bannerOpen.set(false);
    try {
      localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      // Storage blocked: the choice applies to this visit only.
    }
  }

  reopen(): void {
    this.bannerOpen.set(true);
  }
}
