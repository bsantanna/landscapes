// Fills the gaps Langfuse never recorded from the run's local omp session log (~/.omp/agent/sessions/…/<id>.jsonl).
// Only the turns Langfuse has no call for are taken, reduced to the shape Langfuse calls reduce to.
import { reduceUserText, type ReducedGeneration, type ReducedSession } from './reduce.ts';

interface Part {
  type?: string;
  text?: string;
  name?: string;
}

interface OmpAssistant {
  role: 'assistant';
  model?: string;
  content?: Part[];
  usage?: { input?: number; output?: number; cacheRead?: number; reasoningTokens?: number };
  /** Request start and end, epoch ms. */
  timestamp: number;
  completedAt: number;
}

interface Entry {
  type?: string;
  thinkingLevel?: string;
  message?: { role?: string; content?: unknown } & Partial<OmpAssistant>;
}

/** omp and the gateway stamp the same call a few ms apart: a turn ending within this of a Langfuse call's end is that call. */
const SAME_CALL_MS = 1000;

const textOf = (content: unknown): string =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? (content as Part[]).filter((p) => p.type === 'text' && typeof p.text === 'string').map((p) => p.text).join('\n')
      : '';

/**
 * The assistant turns of an omp session log that match none of `knownEnds` (Langfuse calls' end times, ISO),
 * as reduced generations. Langfuse counts output tokens without reasoning, so omp's output is reduced by its
 * reasoning tokens. Langfuse records no ttft for these runs, so none is taken here either.
 */
export function ompTurns(jsonl: string, knownEnds: string[]): ReducedGeneration[] {
  const ends = knownEnds.map((end) => Date.parse(end));
  const known = (completedAt: number) => ends.some((end) => Math.abs(end - completedAt) <= SAME_CALL_MS);
  const generations: ReducedGeneration[] = [];
  let effort: string | null = null;
  let pendingUser: string[] = [];
  for (const raw of jsonl.split('\n')) {
    if (!raw.trim()) continue;
    const entry = JSON.parse(raw) as Entry;
    if (entry.type === 'thinking_level_change') effort = entry.thinkingLevel ?? null;
    if (entry.type !== 'message' || !entry.message) continue;
    const message = entry.message;
    if (message.role === 'user') pendingUser.push(reduceUserText(textOf(message.content)));
    if (message.role !== 'assistant') continue;
    const turn = message as OmpAssistant;
    const newUser = pendingUser;
    pendingUser = [];
    if (known(turn.completedAt)) continue;
    const usage = turn.usage ?? {};
    const parts = turn.content ?? [];
    generations.push({
      startTime: new Date(turn.timestamp).toISOString(),
      endTime: new Date(turn.completedAt).toISOString(),
      latencyMs: turn.completedAt - turn.timestamp,
      ttftMs: null,
      model: turn.model ?? '',
      reasoningEffort: effort,
      usage: {
        input: usage.input ?? 0,
        output: (usage.output ?? 0) - (usage.reasoningTokens ?? 0),
        cached: usage.cacheRead ?? 0,
        reasoning: usage.reasoningTokens ?? 0,
      },
      newUser,
      output: {
        text: textOf(parts),
        tools: parts.filter((p) => p.type === 'toolCall' && p.name).map((p) => p.name as string),
      },
    });
  }
  return generations;
}

/** The session with the omp log's turns that Langfuse missed added, in start-time order. */
export function withOmpTurns(session: ReducedSession, jsonl: string): ReducedSession {
  const missing = ompTurns(jsonl, session.generations.map((g) => g.endTime));
  const generations = [...session.generations, ...missing].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return { ...session, generations };
}
