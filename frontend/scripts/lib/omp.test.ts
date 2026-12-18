import { describe, expect, it } from 'vitest';
import { ompTurns, withOmpTurns } from './omp.ts';
import type { ReducedGeneration, ReducedSession } from './reduce.ts';

const T = (s: string) => Date.parse(`2026-12-18T${s}Z`);
const line = (o: object) => JSON.stringify(o);
const assistant = (start: string, end: string, content: object[], usage = { input: 3365, output: 925, cacheRead: 118784, reasoningTokens: 301 }) =>
  line({
    type: 'message',
    timestamp: new Date(T(end)).toISOString(),
    message: { role: 'assistant', model: 'Ornith-1.5-122B', usage, timestamp: T(start), completedAt: T(end), duration: T(end) - T(start), ttft: 900, content },
  });
const user = (content: unknown) => line({ type: 'message', message: { role: 'user', content } });

const JSONL = [
  line({ type: 'session', id: 's' }),
  line({ type: 'thinking_level_change', thinkingLevel: 'high' }),
  user('/skill:world-taste start'),
  assistant('12:14:31.600', '12:15:27.790', [{ type: 'text', text: 'already in Langfuse' }]),
  user([{ type: 'text', text: 'adjusts - roofs are below the houses' }, { type: 'image', data: '…' }]),
  line({ type: 'message', message: { role: 'toolResult', content: [{ type: 'text', text: 'ok' }] } }),
  assistant('12:50:30', '12:51:00', [
    { type: 'thinking', thinking: 'hmm' },
    { type: 'text', text: 'Fixing the roofs.' },
    { type: 'toolCall', name: 'edit' },
    { type: 'toolCall', name: 'bash' },
  ]),
  line({ type: 'custom', customType: 'model_usage' }),
  assistant('12:52:00', '12:53:00', [{ type: 'text', text: '## Fixed' }]),
].join('\n');

describe('ompTurns', () => {
  it('reduces the assistant turns Langfuse has no call for, as Langfuse would have recorded them', () => {
    const turns = ompTurns(JSONL, ['2026-12-18T12:15:27.797Z']);
    expect(turns).toEqual<ReducedGeneration[]>([
      {
        startTime: '2026-12-18T12:50:30.000Z',
        endTime: '2026-12-18T12:51:00.000Z',
        latencyMs: 30000,
        ttftMs: null,
        model: 'Ornith-1.5-122B',
        reasoningEffort: 'high',
        // Langfuse counts output without reasoning: 925 - 301.
        usage: { input: 3365, output: 624, cached: 118784, reasoning: 301 },
        newUser: ['adjusts - roofs are below the houses'],
        output: { text: 'Fixing the roofs.', tools: ['edit', 'bash'] },
      },
      expect.objectContaining({ startTime: '2026-12-18T12:52:00.000Z', newUser: [], output: { text: '## Fixed', tools: [] } }),
    ]);
  });

  it('matches a Langfuse call by its end time, within a second either way (the clocks differ by milliseconds)', () => {
    expect(ompTurns(JSONL, ['2026-12-18T12:15:27.700Z', '2026-12-18T12:53:00.400Z']).map((g) => g.output.text)).toEqual([
      'Fixing the roofs.',
    ]);
  });

  it('fills a missing start as well as a missing end', () => {
    // Langfuse has only the middle call: the first and last come from the log.
    expect(ompTurns(JSONL, ['2026-12-18T12:51:00.010Z']).map((g) => g.output.text)).toEqual(['already in Langfuse', '## Fixed']);
  });
});

describe('withOmpTurns', () => {
  it('adds the missing turns in time order, and keeps the session otherwise as it was', () => {
    const known = { startTime: '2026-12-18T12:50:30.050Z', endTime: '2026-12-18T12:51:00.010Z' } as ReducedGeneration;
    const session: ReducedSession = { sessionId: 's', firstUserTexts: ['x'], generations: [known] };
    const merged = withOmpTurns(session, JSONL);
    expect(merged.firstUserTexts).toEqual(['x']);
    expect(merged.generations.map((g) => g.startTime)).toEqual([
      '2026-12-18T12:14:31.600Z',
      '2026-12-18T12:50:30.050Z',
      '2026-12-18T12:52:00.000Z',
    ]);
    expect(merged.generations[1]).toBe(known);
  });
});
