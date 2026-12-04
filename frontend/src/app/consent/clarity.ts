import { DOCUMENT, InjectionToken, effect, inject } from '@angular/core';
import { CLARITY_PROJECT_ID } from '../site-config';
import { CookieConsent } from './cookie-consent';

/** Reloads the page; a token so tests can observe it. */
export const PAGE_RELOAD = new InjectionToken<() => void>('PAGE_RELOAD', {
  factory: () => {
    const document = inject(DOCUMENT);
    return () => document.defaultView?.location.reload();
  },
});

type ClarityWindow = Window & { clarity?: ClarityApi };
type ClarityApi = ((...args: unknown[]) => void) & { q?: unknown[][] };

/**
 * Loads Microsoft Clarity once the visitor accepts analytics cookies, and passes every later
 * change of mind on to it (Clarity's consent API); withdrawing consent reloads the page without
 * Clarity. Nothing is loaded before consent.
 * Call in an injection context.
 */
export function connectClarity(): void {
  const consent = inject(CookieConsent);
  const document = inject(DOCUMENT);
  const reload = inject(PAGE_RELOAD);
  effect(() => {
    const choice = consent.choice();
    const window = document.defaultView as ClarityWindow | null;
    if (!window || choice === null) {
      return;
    }
    if (choice === 'accepted' && !window.clarity) {
      // Microsoft's snippet: queue calls until the tag script has loaded.
      const clarity: ClarityApi = (...args) => (clarity.q ??= []).push(args);
      window.clarity = clarity;
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`;
      document.head.appendChild(script);
    }
    window.clarity?.('consentv2', {
      ad_Storage: 'denied',
      analytics_Storage: choice === 'accepted' ? 'granted' : 'denied',
    });
    // Denied consent only makes Clarity cookieless; it keeps recording. Withdrawing consent after
    // Clarity loaded reloads the page, which drops the script; the stored choice keeps it out.
    if (choice === 'rejected' && window.clarity) {
      reload();
    }
  });
}
