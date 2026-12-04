// Pure helpers for the session timeline: phases, human waits, axis ticks and labels.
import type { TimelineCall } from '../content/types';

export interface TimelinePhase {
  /** 0 for the initial build, k for adjustment k. */
  phase: number;
  /** Index of the phase's first call in the session, for call numbers. */
  first: number;
  start: number;
  end: number;
  calls: TimelineCall[];
}

/** A stretch with no model call because the run was waiting on a human message. */
export interface HumanWait {
  phase: number;
  from: number;
  to: number;
}

/** When the last call ends, in ms after the first call started. */
export const sessionEnd = (calls: TimelineCall[]): number => calls.reduce((end, c) => Math.max(end, c.t + c.d), 0);

/** Consecutive calls grouped by phase, in session order. */
export function phasesOf(calls: TimelineCall[]): TimelinePhase[] {
  const phases: TimelinePhase[] = [];
  calls.forEach((call, i) => {
    const last = phases.at(-1);
    if (last && last.phase === call.phase) {
      last.calls.push(call);
      last.end = Math.max(last.end, call.t + call.d);
    } else {
      phases.push({ phase: call.phase, first: i, start: call.t, end: call.t + call.d, calls: [call] });
    }
  });
  return phases;
}

/** The gap before each adjustment's first call: the report was out and the human had not written yet. */
export function humanWaits(calls: TimelineCall[]): HumanWait[] {
  const phases = phasesOf(calls);
  return phases.slice(1).map((p, k) => ({ phase: p.phase, from: phases[k].end, to: p.start }));
}

const STEPS_MIN = [1, 2, 5, 10, 15, 20, 30, 60, 120, 240];

/** Axis ticks in ms, starting at 0, a round number of minutes apart, at most `max` of them. */
export function ticksFor(totalMs: number, max = 7): number[] {
  const step = (STEPS_MIN.find((m) => totalMs / (m * 60_000) < max) ?? STEPS_MIN.at(-1)!) * 60_000;
  const ticks: number[] = [];
  for (let t = 0; t <= totalMs; t += step) ticks.push(t);
  return ticks;
}

/** "0:00", "12:05", "1:02:09". */
export function clock(ms: number): string {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60));
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

/** "0.4 s", "12 s". */
export const seconds = (ms: number): string => (ms < 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`);

/** What the call asked for: its tools, or "reply" for a text answer. */
export const callLabel = (call: TimelineCall): string => (call.tools.length ? call.tools.join(', ') : 'reply');

/** Position on a track as CSS percentages; a minimum width keeps short calls visible. */
export function place(from: number, to: number, total: number, minPct = 0.12): { left: string; width: string } {
  const left = total > 0 ? (from / total) * 100 : 0;
  const width = total > 0 ? Math.max(((to - from) / total) * 100, minPct) : 0;
  const pct = (n: number) => `${+n.toFixed(3)}%`;
  return { left: pct(left), width: pct(Math.min(width, 100 - left)) };
}
