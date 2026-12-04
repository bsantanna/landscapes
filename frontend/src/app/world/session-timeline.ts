import { Component, ElementRef, computed, effect, input, signal, untracked, viewChild } from '@angular/core';
import type { CatalogWorld, TimelineCall } from '../content/types';
import { formatTokens } from '../shared/format';
import { callLabel, clock, humanWaits, phasesOf, place, seconds, sessionEnd, ticksFor } from './timeline';

/**
 * The session on one clock: a collapsible strip of every model call, and a modal with one row per
 * call, Langfuse-style. Calls load from the world's timeline file the first time the panel opens.
 */
@Component({
  selector: 'app-session-timeline',
  templateUrl: './session-timeline.html',
  // A block, so the page's `space-y-3` spacing applies to it like to the other panels.
  host: { class: 'block' },
})
export class SessionTimeline {
  readonly world = input.required<CatalogWorld>();

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('rows');
  private readonly open = signal(false);
  protected readonly calls = signal<TimelineCall[] | null>(null);
  protected readonly failed = signal(false);
  private loading: string | null = null;

  protected readonly total = computed(() => sessionEnd(this.calls() ?? []));
  protected readonly ticks = computed(() => ticksFor(this.total()));
  protected readonly phases = computed(() => phasesOf(this.calls() ?? []));
  protected readonly waits = computed(() => humanWaits(this.calls() ?? []));
  /** Adjustment k's message, for phase headers. */
  protected readonly messages = computed(() => this.world().adjustments.map((a) => a.message));
  protected readonly generatingMs = computed(() => (this.calls() ?? []).reduce((sum, c) => sum + c.d, 0));
  protected readonly waitingMs = computed(() => this.waits().reduce((sum, w) => sum + w.to - w.from, 0));

  protected readonly place = place;
  protected readonly clock = clock;
  protected readonly seconds = seconds;
  protected readonly label = callLabel;

  constructor() {
    // A new world (arrow keys reuse this component) drops the old calls, and reloads them if open.
    effect(() => {
      this.world();
      untracked(() => {
        this.calls.set(null);
        this.failed.set(false);
        this.loading = null;
        if (this.open()) this.load();
      });
    });
  }

  protected onToggle(event: Event): void {
    this.open.set((event.target as HTMLDetailsElement).open);
    if (this.open()) this.load();
  }

  private load(): void {
    const url = this.world().media.timeline;
    if (this.calls() || this.loading === url) return;
    this.loading = url;
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<TimelineCall[]>;
      })
      .then((calls) => this.loading === url && this.calls.set(calls))
      .catch(() => this.loading === url && this.failed.set(true));
  }

  protected showRows(): void {
    this.dialog()?.nativeElement.showModal();
  }

  protected closeRows(): void {
    this.dialog()?.nativeElement.close();
  }

  /** A click on the backdrop (the dialog element itself, outside its panel) closes it. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeRows();
  }

  protected tip(call: TimelineCall, n: number): string {
    const ttft = call.ttft === null ? '' : ` (first token ${seconds(call.ttft)})`;
    return `#${n} · ${callLabel(call)}\nat ${clock(call.t)} · ${seconds(call.d)}${ttft}\n` +
      `in ${formatTokens(call.input)} · cached ${formatTokens(call.cached)} · out ${formatTokens(call.output)}`;
  }

  /** The first-token share of a call's bar, as a CSS width. */
  protected ttftWidth(call: TimelineCall): string {
    return call.ttft === null || call.d === 0 ? '0%' : `${Math.min(100, (call.ttft / call.d) * 100)}%`;
  }
}
