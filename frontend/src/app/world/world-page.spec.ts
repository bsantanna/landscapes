import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG, neighbours } from '../content/catalog';
import { WorldPage } from './world-page';

import { WEBGPU_CHECK } from './webgpu';

let gpu = true;

const scene = CATALOG.scenes[0];
const plain = scene.worlds.find((w) => w.adjustments.length === 0)!;
const adjusted = scene.worlds.find((w) => w.adjustments.length > 0)!;

async function render(modelSlug: string) {
  const fixture = TestBed.createComponent(WorldPage);
  fixture.componentRef.setInput('scene', scene.slug);
  fixture.componentRef.setInput('model', modelSlug);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('WorldPage', () => {
  beforeEach(() => {
    gpu = true;
    TestBed.configureTestingModule({
      imports: [WorldPage],
      providers: [provideRouter([]), { provide: WEBGPU_CHECK, useValue: () => gpu }],
    });
  });

  it('has no adjustments section for a world without adjustments', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    expect(el.querySelector('[data-testid="adjustments"]')).toBeNull();
    expect(el.querySelector('article')!.textContent).not.toContain('✎');
  });

  it('shows each adjustment message and report', async () => {
    const el: HTMLElement = (await render(adjusted.model.slug)).nativeElement;
    const section = el.querySelector('[data-testid="adjustments"]')!;
    expect(section).not.toBeNull();
    expect(section.textContent).toContain(adjusted.adjustments[0].message.slice(0, 30));
    expect(section.querySelectorAll('.report').length).toBe(adjusted.adjustments.filter((a) => a.reportHtml).length);
  });

  it('shows the WebGPU notice when WebGPU is missing', async () => {
    gpu = false;
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    expect(el.querySelector('[data-testid="webgpu-notice"]')?.textContent).toContain('needs WebGPU');
  });

  it('goes to the next world on ArrowRight', async () => {
    await render(plain.model.slug);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    const next = neighbours(scene.slug, plain.model.slug).next!;
    expect(navigate).toHaveBeenCalledWith(['/scenes', scene.slug, next.model.slug]);
  });

  it('opens the live world in a new tab', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    const enter = el.querySelector<HTMLAnchorElement>('[data-testid="enter-world"]')!;
    expect(enter.getAttribute('target')).toBe('_blank');
    expect(enter.getAttribute('rel')).toBe('noopener');
    expect(enter.getAttribute('href')).toBe(plain.media.world);
  });
});
