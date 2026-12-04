import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { CookieConsent } from '../consent/cookie-consent';
import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  const render = () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('links the pages, the project and the legal pages', () => {
    const hrefs = [...render().querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const href of [
      '/',
      '/about',
      '/privacy',
      '/terms',
      'https://github.com/bsantanna/landscapes',
      'https://github.com/bsantanna/landscapes/issues',
      'https://github.com/btech-software/agent-lab',
      'https://github.com/btech-software',
    ]) {
      expect(hrefs).toContain(href);
    }
  });

  it('reopens the cookie banner from "Cookie settings"', () => {
    const footer = render();
    const button = [...footer.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Cookie settings');
    button!.click();
    expect(TestBed.inject(CookieConsent).bannerOpen()).toBe(true);
  });
});
