import { Component, computed, effect, input, signal, untracked } from '@angular/core';
import type { CatalogWorld, TimelineCall } from '../content/types';
import { formatTokens } from '../shared/format';
import { callLabel, clock, humanWaits, place, seconds, sessionEnd, ticksFor } from './timeline';

/**
 * The session on one clock: a collapsible strip of every model call, with a legend. Calls load
 * from the world's timeline file the first time the panel opens.
 */
@Component({
  selector: 'app-session-timeline',
  templateUrl: './session-timeline.html',
  // A block, so the page's `space-y-3` spacing applies to it like to the other panels.
  host: { class: 'block' },
})
export class SessionTimeline {
  readonly world = input.required<CatalogWorld>();

  private readonly open = signal(false);
  protected readonly calls = signal<TimelineCall[] | null>(null);
  protected readonly failed = signal(false);
  private loading: string | null = null;

  protected readonly total = computed(() => sessionEnd(this.calls() ?? []));
  protected readonly ticks = computed(() => ticksFor(this.total()));
  protected readonly waits = computed(() => humanWaits(this.calls() ?? []));
  protected readonly generatingMs = computed(() => (this.calls() ?? []).reduce((sum, c) => sum + c.d, 0));
  protected readonly waitingMs = computed(() => this.waits().reduce((sum, w) => sum + w.to - w.from, 0));

  protected readonly place = place;
  protected readonly clock = clock;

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

  protected tip(call: TimelineCall, n: number): string {
    const ttft = call.ttft === null ? '' : ` (first token ${seconds(call.ttft)})`;
    return `#${n} · ${callLabel(call)}\nat ${clock(call.t)} · ${seconds(call.d)}${ttft}\n` +
      `in ${formatTokens(call.input)} · cached ${formatTokens(call.cached)} · out ${formatTokens(call.output)}`;
  }
}
