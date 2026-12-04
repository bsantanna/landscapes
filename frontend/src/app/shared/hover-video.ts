import { Directive, ElementRef, PLATFORM_ID, afterNextRender, inject, OnDestroy } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * On a `<video muted playsinline preload="none">`: plays while hovered (or, on touch devices,
 * while 60% visible), pauses and rewinds after. Inert under reduced motion and on the server.
 */
@Directive({
  selector: 'video[appHoverVideo]',
  exportAs: 'appHoverVideo',
  host: { '(pointerenter)': 'play()', '(pointerleave)': 'stop()' },
})
export class HoverVideo implements OnDestroy {
  private readonly video = inject<ElementRef<HTMLVideoElement>>(ElementRef).nativeElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private observer?: IntersectionObserver;
  /** Hover events can come from the card around the video; the card calls play/stop too. */

  constructor() {
    // Angular sets `muted` only as an attribute on client-created videos; the property is what counts.
    this.video.muted = true;
    afterNextRender(() => {
      if (prefersReducedMotion() || !matchMedia('(hover: none)').matches) return;
      this.observer = new IntersectionObserver(
        ([entry]) => (entry.intersectionRatio >= 0.6 ? this.play() : this.stop()),
        { threshold: [0, 0.6] },
      );
      this.observer.observe(this.video);
    });
  }

  play(): void {
    if (!this.browser || prefersReducedMotion()) return;
    this.video.preload = 'auto';
    this.video.play().catch(() => undefined);
  }

  stop(): void {
    if (!this.browser) return;
    this.video.pause();
    this.video.currentTime = 0;
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
