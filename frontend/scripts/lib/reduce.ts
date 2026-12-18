// Reduces a session's raw Langfuse generations to the small shape the content build reads.
import type { RawObservation } from './langfuse.ts';

export interface ReducedGeneration {
  startTime: string;
  endTime: string;
  latencyMs: number;
  ttftMs: number | null;
  model: string;
  reasoningEffort: string | null;
  usage: { input: number; output: number; cached: number; reasoning: number };
  /**
   * The user-role messages after the last assistant message in this call's input, in order: this
   * turn's new inputs. A skill invocation is reduced to its header line and the text after its last
   * `User:`; any other message is cut to 4000 chars.
   */
  newUser: string[];
  /** Full assistant text; tool-call function names. */
  output: { text: string; tools: string[] };
}

/** `generations` are sorted by startTime. */
export interface ReducedSession {
  sessionId: string;
  firstUserTexts: string[];
  generations: ReducedGeneration[];
}

const NEW_USER_MAX = 4000;
const SKILL_MARKER = 'User invoked the "';

interface Message {
  role?: string;
  content?: unknown;
  tool_calls?: { function?: { name?: string } }[];
}

interface Part {
  type?: string;
  text?: string;
  name?: string;
}

const parse = (json: string | null): unknown => (json == null ? null : JSON.parse(json));

/** Text of a message's content: a string, or the text parts of a parts array (images dropped). */
function contentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return (content as Part[])
    .filter((part) => part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('\n');
}

function userTexts(messages: Message[]): string[] {
  return messages.filter((m) => m.role === 'user').map((m) => contentText(m.content));
}

/** A skill invocation keeps its header line and the text after its last `User:`; others are cut. */
export function reduceUserText(text: string): string {
  const marker = text.indexOf(SKILL_MARKER);
  if (marker === -1) return text.slice(0, NEW_USER_MAX);
  const lineStart = text.lastIndexOf('\n', marker) + 1;
  const lineEnd = text.indexOf('\n', marker);
  const header = text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim();
  const user = text.lastIndexOf('User:');
  return user < marker ? header : `${header}\n\nUser: ${text.slice(user + 'User:'.length).trim()}`;
}

function newUserTexts(messages: Message[]): string[] {
  const lastAssistant = messages.findLastIndex((m) => m.role === 'assistant');
  return userTexts(messages.slice(lastAssistant + 1)).map(reduceUserText);
}

/**
 * The reply is an assistant message, or, when the model called tools, an array of
 * `function_call` items. The gateway logs no text alongside those items.
 */
function replyOutput(reply: unknown): ReducedGeneration['output'] {
  if (Array.isArray(reply)) {
    const items = reply as Part[];
    return {
      text: '',
      tools: items.filter((item) => item.type === 'function_call' && item.name).map((item) => item.name as string),
    };
  }
  const message = (reply ?? {}) as Message;
  return {
    text: contentText(message.content),
    tools: (message.tool_calls ?? []).map((call) => call.function?.name).filter((name): name is string => !!name),
  };
}

const ms = (seconds: number | null): number | null => (seconds == null ? null : Math.round(seconds * 1000));

function reduceGeneration(observation: RawObservation, messages: Message[]): ReducedGeneration {
  const usage = observation.usageDetails ?? {};
  const effort = observation.modelParameters?.['reasoning_effort'];
  return {
    startTime: observation.startTime,
    endTime: observation.endTime ?? observation.startTime,
    latencyMs: ms(observation.latency) ?? 0,
    ttftMs: ms(observation.timeToFirstToken),
    model: observation.model ?? '',
    reasoningEffort: typeof effort === 'string' ? effort : null,
    usage: {
      input: usage['input'] ?? 0,
      output: usage['output'] ?? 0,
      cached: usage['input_cached_tokens'] ?? 0,
      reasoning: usage['output_reasoning_tokens'] ?? 0,
    },
    newUser: newUserTexts(messages),
    output: replyOutput(parse(observation.output)),
  };
}

/**
 * Accumulates reduced generations one observation at a time, so a caller can reduce
 * while streaming and drop each raw observation (whose input is the whole conversation).
 */
function sessionReducer(sessionId: string) {
  const generations: ReducedGeneration[] = [];
  let earliest: { startTime: string; texts: string[] } | null = null;
  return {
    add(observation: RawObservation): void {
      const messages = (parse(observation.input) ?? []) as Message[];
      generations.push(reduceGeneration(observation, messages));
      if (!earliest || observation.startTime < earliest.startTime) {
        earliest = { startTime: observation.startTime, texts: userTexts(messages) };
      }
    },
    result(): ReducedSession {
      generations.sort((a, b) => a.startTime.localeCompare(b.startTime));
      return { sessionId, firstUserTexts: earliest?.texts ?? [], generations };
    },
  };
}

export function reduceSession(sessionId: string, observations: Iterable<RawObservation>): ReducedSession {
  const reducer = sessionReducer(sessionId);
  for (const observation of observations) reducer.add(observation);
  return reducer.result();
}

/** As `reduceSession`, reducing each observation as it arrives from the stream. */
export async function reduceSessionStream(
  sessionId: string,
  observations: AsyncIterable<RawObservation>,
): Promise<ReducedSession> {
  const reducer = sessionReducer(sessionId);
  for await (const observation of observations) reducer.add(observation);
  return reducer.result();
}
