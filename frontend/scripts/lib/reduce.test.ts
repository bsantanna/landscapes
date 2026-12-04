import { describe, expect, it, vi } from 'vitest';
import { fetchSessionObservations, type RawObservation } from './langfuse.ts';
import { reduceSession } from './reduce.ts';

const obs = (over: Partial<RawObservation> & { messages?: unknown[]; reply?: unknown }): RawObservation => {
  const { messages = [{ role: 'user', content: 'hi' }], reply = { role: 'assistant', content: 'ok' }, ...rest } = over;
  return {
    id: 'o1',
    traceId: 't1',
    sessionId: 's1',
    type: 'GENERATION',
    name: 'litellm_request',
    startTime: '2026-12-01T10:00:00.000Z',
    endTime: '2026-12-01T10:00:02.000Z',
    completionStartTime: null,
    model: 'GLM-5.3-Flash-EXL3',
    modelParameters: { reasoning_effort: 'high' },
    usageDetails: { input: 10, output: 5, total: 15 },
    latency: 2,
    timeToFirstToken: null,
    input: JSON.stringify(messages),
    output: JSON.stringify(reply),
    ...rest,
  };
};

describe('reduceSession', () => {
  it('sorts generations by startTime', () => {
    const s = reduceSession('s1', [
      obs({ startTime: '2026-12-01T10:00:05.000Z', reply: { role: 'assistant', content: 'second' } }),
      obs({ startTime: '2026-12-01T10:00:01.000Z', reply: { role: 'assistant', content: 'first' } }),
    ]);
    expect(s.sessionId).toBe('s1');
    expect(s.generations.map((g) => g.output.text)).toEqual(['first', 'second']);
  });

  it('takes text from string and parts content, dropping image parts', () => {
    const s = reduceSession('s1', [
      obs({
        messages: [
          { role: 'system', content: 'sys' },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'look at' },
              { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } },
              { type: 'text', text: 'this' },
            ],
          },
        ],
        reply: { role: 'assistant', content: [{ type: 'text', text: 'seen' }] },
      }),
    ]);
    const [g] = s.generations;
    expect(g.newUser).toEqual(['look at\nthis']);
    expect(g.newUser.join()).not.toContain('base64');
    expect(g.output.text).toBe('seen');
    expect(s.firstUserTexts).toEqual(['look at\nthis']);
  });

  it('keeps the user-role messages after the last assistant message, in order, each cut to 4000 characters', () => {
    const long = 'x'.repeat(5000);
    const s = reduceSession('s1', [
      obs({
        messages: [
          { role: 'user', content: 'early' },
          { role: 'assistant', content: 'reply' },
          { role: 'user', content: 'older human turn' },
          { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'bash' } }] },
          { role: 'tool', content: 'tool result', tool_call_id: 'c1' },
          { role: 'user', content: long },
          { role: 'user', content: '<system-reminder>\nappended\n</system-reminder>' },
        ],
      }),
    ]);
    expect(s.generations[0].newUser).toEqual(['x'.repeat(4000), '<system-reminder>\nappended\n</system-reminder>']);
  });

  it('keeps every user message when the input has no assistant message, and none when it ends with one', () => {
    const s = reduceSession('s1', [
      obs({ startTime: '2026-12-01T10:00:01.000Z', messages: [{ role: 'user', content: 'a' }, { role: 'user', content: 'b' }] }),
      obs({ startTime: '2026-12-01T10:00:02.000Z', messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'ok' }] }),
    ]);
    expect(s.generations.map((g) => g.newUser)).toEqual([['a', 'b'], []]);
  });

  it('reduces a skill invocation to its header line and the text after the last "User:", however long the skill', () => {
    const header = '[IMPORTANT: User invoked the "systematic-debugging" skill; follow its instructions. Full skill below.]';
    const body = `# Systematic Debugging\n\nUser: is an example inside the skill\n${'y'.repeat(6000)}`;
    const s = reduceSession('s1', [
      obs({
        messages: [
          { role: 'assistant', content: 'done' },
          { role: 'user', content: `<system-reminder>\nx\n</system-reminder>\n${header}\n\n${body}\nUser: adjust the sky seam\n` },
          { role: 'user', content: `${header}\n\n${body}` },
        ],
      }),
    ]);
    expect(s.generations[0].newUser).toEqual([
      `${header}\n\nUser: adjust the sky seam`,
      `${header}\n\nUser: is an example inside the skill\n${'y'.repeat(6000)}`,
    ]);
  });

  it('lists tool-call function names from tool_calls and from function_call items', () => {
    const s = reduceSession('s1', [
      obs({
        startTime: '2026-12-01T10:00:01.000Z',
        reply: {
          role: 'assistant',
          content: 'reading',
          tool_calls: [
            { id: 'a', type: 'function', function: { name: 'read', arguments: '{}' } },
            { id: 'b', type: 'function', function: { name: 'bash', arguments: '{}' } },
          ],
        },
      }),
      obs({
        startTime: '2026-12-01T10:00:02.000Z',
        reply: [
          { id: 'x', call_id: 'c', type: 'function_call', name: 'write', arguments: {} },
          { id: 'y', call_id: 'd', type: 'function_call', name: 'edit', arguments: {} },
        ],
      }),
      obs({ startTime: '2026-12-01T10:00:03.000Z', output: null }),
    ]);
    expect(s.generations.map((g) => g.output)).toEqual([
      { text: 'reading', tools: ['read', 'bash'] },
      { text: '', tools: ['write', 'edit'] },
      { text: '', tools: [] },
    ]);
  });

  it('takes firstUserTexts from the earliest generation only', () => {
    const s = reduceSession('s1', [
      obs({
        startTime: '2026-12-01T10:00:09.000Z',
        messages: [
          { role: 'user', content: 'prompt' },
          { role: 'user', content: 'later turn' },
        ],
      }),
      obs({
        startTime: '2026-12-01T10:00:01.000Z',
        messages: [
          { role: 'system', content: 'sys' },
          { role: 'user', content: 'reminder' },
          { role: 'user', content: 'prompt' },
        ],
      }),
    ]);
    expect(s.firstUserTexts).toEqual(['reminder', 'prompt']);
  });

  it('maps usage, latency and model fields, with missing usage fields as 0', () => {
    const s = reduceSession('s1', [
      obs({
        startTime: '2026-12-01T10:00:01.000Z',
        latency: 47.124,
        timeToFirstToken: 1.5,
        usageDetails: { input: 58743, output: 54, total: 81326, input_cached_tokens: 22528, output_reasoning_tokens: 1 },
      }),
      obs({ startTime: '2026-12-01T10:00:02.000Z', usageDetails: {}, modelParameters: null }),
    ]);
    const [a, b] = s.generations;
    expect(a).toMatchObject({
      startTime: '2026-12-01T10:00:01.000Z',
      endTime: '2026-12-01T10:00:02.000Z',
      latencyMs: 47124,
      ttftMs: 1500,
      model: 'GLM-5.3-Flash-EXL3',
      reasoningEffort: 'high',
      usage: { input: 58743, output: 54, cached: 22528, reasoning: 1 },
    });
    expect(b.usage).toEqual({ input: 0, output: 0, cached: 0, reasoning: 0 });
    expect(b.ttftMs).toBeNull();
    expect(b.reasoningEffort).toBeNull();
  });
});

describe('fetchSessionObservations', () => {
  it('follows meta.cursor until absent and sends auth and user-agent headers', async () => {
    vi.stubEnv('LANGFUSE_API_KEY', 'a2V5');
    const pages = [
      { data: [obs({ id: 'a' }), obs({ id: 'b' })], meta: { cursor: 'c1' } },
      { data: [obs({ id: 'c' })], meta: {} },
    ];
    const fetchImpl = vi.fn(async (_url: string | URL, _init?: RequestInit) => Response.json(pages.shift()));
    const ids: string[] = [];
    for await (const o of fetchSessionObservations('s 1', fetchImpl)) ids.push(o.id);
    vi.unstubAllEnvs();

    expect(ids).toEqual(['a', 'b', 'c']);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [first, second] = fetchImpl.mock.calls.map(([url]) => new URL(url));
    expect(first.pathname).toBe('/api/public/v2/observations');
    expect(Object.fromEntries(first.searchParams)).toEqual({
      type: 'GENERATION',
      sessionId: 's 1',
      fields: 'core,basic,io,model,usage',
      limit: '20',
    });
    expect(second.searchParams.get('cursor')).toBe('c1');
    for (const [, init] of fetchImpl.mock.calls) {
      expect(new Headers(init?.headers).get('Authorization')).toBe('Basic a2V5');
      expect(new Headers(init?.headers).get('User-Agent')).toBe('landscapes-sync');
    }
  });

  it('throws with the status and body on a non-2xx response', async () => {
    vi.stubEnv('LANGFUSE_API_KEY', 'a2V5');
    const fetchImpl = async () => new Response('forbidden', { status: 403 });
    const run = async () => {
      for await (const _ of fetchSessionObservations('s1', fetchImpl)) void _;
    };
    await expect(run()).rejects.toThrow(/403.*forbidden/);
    vi.unstubAllEnvs();
  });
});
