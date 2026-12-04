import { Injector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_RELOAD, connectClarity } from './clarity';
import { CookieConsent } from './cookie-consent';

type ClarityWindow = Window & { clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] } };
const TAG = 'script[src="https://www.clarity.ms/tag/yz1w4p0fix"]';
const tags = () => document.querySelectorAll(TAG).length;

describe('cookie consent', () => {
  beforeEach(() => {
    localStorage.clear();
    document.querySelectorAll('script[src*="clarity.ms"]').forEach((s) => s.remove());
    delete (window as ClarityWindow).clarity;
  });
  afterEach(() => vi.restoreAllMocks());

  it('opens the banner when nothing is stored', () => {
    const consent = TestBed.inject(CookieConsent);
    consent.restore();
    expect(consent.choice()).toBeNull();
    expect(consent.bannerOpen()).toBe(true);
  });

  it('remembers a rejection across visits, without reopening the banner', () => {
    TestBed.inject(CookieConsent).decide('rejected');
    expect(localStorage.getItem('landscapes.consent')).toBe('rejected');
    const next = new CookieConsent();
    next.restore();
    expect(next.choice()).toBe('rejected');
    expect(next.bannerOpen()).toBe(false);
  });

  it('reopens the banner on request', () => {
    const consent = TestBed.inject(CookieConsent);
    consent.decide('accepted');
    consent.reopen();
    expect(consent.bannerOpen()).toBe(true);
  });

  it('still works when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const consent = TestBed.inject(CookieConsent);
    consent.restore();
    expect(consent.bannerOpen()).toBe(true);
    expect(() => consent.decide('accepted')).not.toThrow();
    expect(consent.choice()).toBe('accepted');
  });

  it('stops Clarity when consent is withdrawn, by reloading the page without it', () => {
    const reload = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: PAGE_RELOAD, useValue: reload }] });
    const consent = TestBed.inject(CookieConsent);
    runInInjectionContext(TestBed.inject(Injector), connectClarity);
    consent.decide('accepted');
    TestBed.tick();
    expect(reload).not.toHaveBeenCalled();
    consent.decide('rejected');
    TestBed.tick();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('landscapes.consent')).toBe('rejected');
  });

  it('never reloads for a first Reject, when Clarity was never loaded', () => {
    const reload = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: PAGE_RELOAD, useValue: reload }] });
    runInInjectionContext(TestBed.inject(Injector), connectClarity);
    TestBed.inject(CookieConsent).decide('rejected');
    TestBed.tick();
    expect(reload).not.toHaveBeenCalled();
  });

  it('loads Clarity only after Accept, and passes a later Reject on as denied consent', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PAGE_RELOAD, useValue: () => {} }] });
    const consent = TestBed.inject(CookieConsent);
    runInInjectionContext(TestBed.inject(Injector), connectClarity);
    TestBed.tick();
    expect(tags()).toBe(0);

    consent.decide('rejected');
    TestBed.tick();
    expect(tags()).toBe(0);

    consent.decide('accepted');
    TestBed.tick();
    expect(tags()).toBe(1);

    consent.decide('rejected');
    TestBed.tick();
    expect((window as ClarityWindow).clarity?.q?.at(-1)).toEqual([
      'consentv2',
      { ad_Storage: 'denied', analytics_Storage: 'denied' },
    ]);
  });
});
