import type { Figures } from '../content/types';

/** "63 min" under 2 h, "14 h" from 2 h up, "45 s" under a minute. */
export function formatDuration(ms: number): string {
  const minutes = ms / 60_000;
  if (minutes < 1) return `${Math.round(ms / 1000)} s`;
  if (minutes < 120) return `${Math.round(minutes)} min`;
  return `${Math.round(minutes / 60)} h`;
}

/** Video length: "0:30", "2:05". */
export function formatClock(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "14.4 M", "81 k", "512". */
export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} k`;
  return String(Math.round(n));
}

/** Langfuse `input` excludes cached tokens. */
export const totalTokens = (f: Figures): number => f.input + f.cached + f.output;

/** Share of the prompt that was served from cache, 0–1. */
export const cachedShare = (f: Figures): number => (f.input + f.cached === 0 ? 0 : f.cached / (f.input + f.cached));

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
