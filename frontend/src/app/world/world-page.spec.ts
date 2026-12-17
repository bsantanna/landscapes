import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { neighbours, sceneBySlug } from '../content/catalog';
import { WorldPage } from './world-page';

import { WEBGPU_CHECK } from './webgpu';

let gpu = true;

const scene = sceneBySlug('sunset-valley')!;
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
    localStorage.clear();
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

  it('starts with the final report collapsed, its content still in the page', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    const details = el.querySelector('[data-testid="report"]')!.closest('details')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('[data-testid="report"]')!.textContent!.length).toBeGreaterThan(0);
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

  it('asks for confirmation with usage instructions before entering the world', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    const dialog = el.querySelector<HTMLDialogElement>('[data-testid="enter-world-dialog"]')!;
    dialog.showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
    el.querySelector<HTMLButtonElement>('[data-testid="enter-world"]')!.click();
    expect(dialog.showModal).toHaveBeenCalled();
    const text = dialog.textContent!;
    expect(text).toContain('1–5');
    expect(text).toContain('drag with');
    expect(text).toContain('Sound');
  });

  it('opens the live world in a new tab once confirmed', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    const enter = el.querySelector<HTMLAnchorElement>('[data-testid="enter-world-go"]')!;
    expect(enter.getAttribute('target')).toBe('_blank');
    expect(enter.getAttribute('rel')).toBe('noopener');
    expect(enter.getAttribute('href')).toBe(plain.media.world);
  });

  it('remembers "do not show again" and then opens the world directly', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    const dialog = el.querySelector<HTMLDialogElement>('[data-testid="enter-world-dialog"]')!;
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    const box = el.querySelector<HTMLInputElement>('[data-testid="enter-world-skip"]')!;
    box.click();
    const go = el.querySelector<HTMLAnchorElement>('[data-testid="enter-world-go"]')!;
    go.addEventListener('click', (e) => e.preventDefault());
    go.click();
    expect(localStorage.getItem('landscapes.skipEnterInfo')).toBe('1');

    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    el.querySelector<HTMLButtonElement>('[data-testid="enter-world"]')!.click();
    expect(open).toHaveBeenCalledWith(plain.media.world, '_blank', 'noopener');
    expect(dialog.showModal).not.toHaveBeenCalled();
  });

  it('does not remember the choice when the dialog is cancelled', async () => {
    const el: HTMLElement = (await render(plain.model.slug)).nativeElement;
    el.querySelector<HTMLDialogElement>('[data-testid="enter-world-dialog"]')!.close = vi.fn();
    el.querySelector<HTMLInputElement>('[data-testid="enter-world-skip"]')!.click();
    el.querySelector<HTMLButtonElement>('[data-testid="enter-world-cancel"]')!.click();
    expect(localStorage.getItem('landscapes.skipEnterInfo')).toBeNull();
  });
});
