import { describe, expect, it } from 'vitest';
import type { TimelineCall } from '../content/types';
import { callLabel, clock, humanWaits, phasesOf, place, sessionEnd, ticksFor } from './timeline';

const call = (t: number, d: number, phase = 0, tools: string[] = ['bash']): TimelineCall => ({
  t, d, ttft: 100, phase, input: 1, cached: 0, output: 1, tools,
});

describe('timeline helpers', () => {
  const calls = [call(0, 1000), call(2000, 3000), call(60_000, 500, 1), call(61_000, 4000, 1), call(90_000, 1000, 2)];

  it('ends the session at the latest call end', () => {
    expect(sessionEnd(calls)).toBe(91_000);
    expect(sessionEnd([])).toBe(0);
  });

  it('groups calls by phase, with spans and first indices', () => {
    expect(phasesOf(calls).map(({ phase, first, start, end, calls }) => [phase, first, start, end, calls.length])).toEqual([
      [0, 0, 0, 5000, 2],
      [1, 2, 60_000, 65_000, 2],
      [2, 4, 90_000, 91_000, 1],
    ]);
  });

  it('finds the human wait before each adjustment', () => {
    expect(humanWaits(calls)).toEqual([
      { phase: 1, from: 5000, to: 60_000 },
      { phase: 2, from: 65_000, to: 90_000 },
    ]);
  });

  it('picks round-minute ticks, at most seven', () => {
    expect(ticksFor(60 * 60_000)).toEqual([0, 10, 20, 30, 40, 50, 60].map((m) => m * 60_000));
    expect(ticksFor(3 * 60_000)).toEqual([0, 1, 2, 3].map((m) => m * 60_000));
  });

  it('formats clocks, labels and positions', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(725_000)).toBe('12:05');
    expect(clock(3_729_000)).toBe('1:02:09');
    expect(callLabel(call(0, 1, 0, []))).toBe('reply');
    expect(callLabel(call(0, 1, 0, ['read', 'grep']))).toBe('read, grep');
    expect(place(250, 500, 1000)).toEqual({ left: '25%', width: '25%' });
    expect(place(999, 999, 1000).width).toBe('0.1%');
  });
});
