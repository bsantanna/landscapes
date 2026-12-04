import { describe, expect, it } from 'vitest';
import type { Figures } from '../content/types';
import { cachedShare, formatClock, formatDuration, formatTokens, totalTokens } from './format';

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(63 * 60_000)).toBe('63 min');
    expect(formatDuration(14 * 3_600_000)).toBe('14 h');
    expect(formatDuration(119 * 60_000)).toBe('119 min');
    expect(formatDuration(45_000)).toBe('45 s');
    expect(formatClock(30)).toBe('0:30');
    expect(formatClock(125)).toBe('2:05');
  });

  it('formats tokens', () => {
    expect(formatTokens(14_400_000)).toBe('14.4 M');
    expect(formatTokens(81_000)).toBe('81 k');
    expect(formatTokens(512)).toBe('512');
  });

  it('totals input, cached and output tokens', () => {
    const f = { input: 100, cached: 300, output: 50, reasoning: 20 } as Figures;
    expect(totalTokens(f)).toBe(450);
    expect(cachedShare(f)).toBe(0.75);
  });
});
