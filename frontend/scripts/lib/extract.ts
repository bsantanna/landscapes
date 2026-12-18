// Extraction rules: turn a reduced Langfuse session into the WorldRecord the pages show.
// Texts come out uncleaned; content:sync cleans them before writing.
import { createHash } from 'node:crypto';
import type { Figures, SceneInfo, TimelineCall, WorldRecord } from '../../src/app/content/types.ts';
import type { ReducedGeneration, ReducedSession } from './reduce.ts';

/** A `WORLD:` line through the next line-leading `DIALS:` line. */
export const PROMPT_BLOCK = /WORLD:[^\n]*(?:\n[^\n]*)*?\nDIALS:[^\n]*/g;
/** The skill body declares the block as a template whose values are `<placeholders>`. */
export const isTemplate = (block: string) => /^WORLD:\s*</.test(block);

const SKILL_INVOCATION = /User invoked the "([^"]+)" skill/;
/** An XML-like block `<tag …>…</tag>` with a lowercase tag name: agent-injected text. */
const TAG_BLOCK = /<([a-z][a-z0-9_-]*)\b[^>]*>[\s\S]*?<\/\1>/g;
/** A line-leading tag block that never closes: the reducer cut its end off (NEW_USER_MAX). Runs to the end. */
const CUT_TAG_BLOCK = /(?:^|\n)[ \t]*<([a-z][a-z0-9_-]*)\b[^>]*>(?![\s\S]*<\/\1>)[\s\S]*$/;
/**
 * Side requests from the harness: UI requests, the handoff writer, and transcript summaries (the
 * transcript arrives raw, chat-template tokens included). Their generations are not part of the run.
 */
const SIDE_CALL_TAGS = [
  '<title-request>',
  '<composer-prediction>',
  '<recap>',
  '<critical>\nWrite a handoff document',
  '<conversation>',
  '<\u200b｜begin▁of▁sentence｜>',
];

/**
 * Untagged lines the harness writes into user messages; humanText drops each matching line.
 * Every pattern comes from real session text (see the fixture tests).
 */
export const HARNESS_NOTICES: RegExp[] = [
  /^Attached image\(s\) from tool result:/, // a tool returned images; the images follow as parts
  /^Supervised process\b/, // "Supervised process world-dev failed with exit code 143."
  // The note the harness puts before a message with an attached image:
  /^The user attached an image as `\$\$IMG\d+\$\$` in their visible message\.$/,
  /^Source path: `[^`]*`$/,
  /^The image is attached to this message — do not `read` the file\b/,
];
/** The marker the harness leaves where an image was attached: `<IMG id="2" size="…" path="…"/>`. */
const IMAGE_MARKER = /<IMG\b[^>]*\/>/g;

/** The text after the last `User:`, trimmed, or null when there is none. */
function afterLastUser(text: string): string | null {
  const at = text.lastIndexOf('User:');
  return at === -1 ? null : text.slice(at + 'User:'.length).trim();
}

/**
 * The world skill prompt from the first user messages. Accepts the live message (skill body, then
 * the prompt after the last `User:`) and the recorded fixture (skill header line, blank line, block).
 */
export function parseSkillPrompt(firstUserTexts: string[]): { skill: string; prompt: string; dials: string | null } {
  for (const text of firstUserTexts) {
    const skill = SKILL_INVOCATION.exec(text)?.[1];
    if (skill === undefined) continue;
    const prompt =
      afterLastUser(text) ??
      [...text.matchAll(PROMPT_BLOCK)].map(([block]) => block).filter((block) => !isTemplate(block)).at(-1);
    if (!prompt || !/^WORLD:/m.test(prompt)) break;
    return { skill, prompt, dials: dialsOf(prompt) };
  }
  throw new Error('no world skill prompt (a skill invocation with a WORLD: block) in the first user messages');
}

const dialsOf = (prompt: string): string | null => /^DIALS:(.*)$/m.exec(prompt)?.[1].trim() ?? null;

export function sceneFingerprint(skill: string, prompt: string): string {
  const normalised = prompt.replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(`${skill}\n${normalised}`).digest('hex').slice(0, 12);
}

/**
 * What the human typed in a user message, or null when it is wholly injected. A skill invocation
 * counts only for the text after its last `User:`. Otherwise every tag block (a cut-off one too) and
 * harness notice line is removed and the trimmed rest is the human's text.
 */
export function humanText(text: string): string | null {
  if (SKILL_INVOCATION.test(text)) return afterLastUser(text) || null;
  let rest = text;
  let previous: string;
  do {
    previous = rest;
    rest = rest.replace(TAG_BLOCK, '');
  } while (rest !== previous);
  rest = rest
    .replace(CUT_TAG_BLOCK, '')
    .replace(IMAGE_MARKER, '')
    .split('\n')
    .filter((line) => !HARNESS_NOTICES.some((notice) => notice.test(line.trim())))
    .join('\n');
  return rest.trim() || null;
}

export const isInjected = (text: string): boolean => humanText(text) === null;

/** A harness side request (session title, next-message prediction), not a turn of the run. */
export const isSideCall = (gen: ReducedGeneration): boolean =>
  gen.newUser.some((text) => SIDE_CALL_TAGS.some((tag) => text.trimStart().startsWith(tag)));

/** A request that never reached the model: no input read, nothing written. Not a turn of the run. */
export const isFailedCall = (gen: ReducedGeneration): boolean =>
  gen.usage.input === 0 && gen.output.text === '' && gen.output.tools.length === 0;

/** 400 or more characters, or a Markdown heading, list or table. */
export function isSubstantial(text: string): boolean {
  return text.length >= 400 || /^ {0,3}(#{1,6}\s|[-*+]\s|\d+[.)]\s|\|.*\|)/m.test(text);
}

const isReport = (g: ReducedGeneration) => g.output.tools.length === 0 && isSubstantial(g.output.text);

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function figuresFor(gens: ReducedGeneration[]): Figures {
  const sum = (pick: (g: ReducedGeneration) => number) => gens.reduce((total, g) => total + pick(g), 0);
  const output = sum((g) => g.usage.output);
  const generationMs = sum((g) => g.latencyMs);
  const tools: Record<string, number> = {};
  for (const name of gens.flatMap((g) => g.output.tools)) tools[name] = (tools[name] ?? 0) + 1;
  return {
    wallMs: Date.parse(gens.at(-1)!.endTime) - Date.parse(gens[0].startTime),
    turns: gens.length,
    input: sum((g) => g.usage.input),
    cached: sum((g) => g.usage.cached),
    output,
    reasoning: sum((g) => g.usage.reasoning),
    generationMs,
    outputTps: generationMs > 0 ? Math.round((output / (generationMs / 1000)) * 10) / 10 : 0,
    ttftMedianMs: median(gens.map((g) => g.ttftMs).filter((ms): ms is number => ms !== null)),
    tools,
  };
}

/** The human text a generation brings in, its new human messages joined by a blank line, or null. */
function arrivingText(gen: ReducedGeneration): string | null {
  const texts = gen.newUser.map(humanText).filter((text): text is string => text !== null);
  return texts.length ? texts.join('\n\n') : null;
}

/** Indices `i > 0` (generation 0 brings the start prompt) where a human message arrives. */
function humanArrivals(gens: ReducedGeneration[]): number[] {
  return gens.flatMap((gen, i) => (i > 0 && arrivingText(gen) !== null ? [i] : []));
}

function lastReportIndex(gens: ReducedGeneration[], from: number, to: number): number {
  for (let i = to - 1; i >= from; i--) if (isReport(gens[i])) return i;
  return -1;
}

/** Each call's place on the session clock, tagged with its phase: 0 before the first human arrival, then k. */
export function timelineFor(gens: ReducedGeneration[], arrivals: number[]): TimelineCall[] {
  const origin = Date.parse(gens[0].startTime);
  let phase = 0;
  return gens.map((g, i) => {
    while (phase < arrivals.length && arrivals[phase] <= i) phase++;
    const start = Date.parse(g.startTime);
    return {
      t: start - origin,
      d: Math.max(0, Date.parse(g.endTime) - start),
      ttft: g.ttftMs,
      phase,
      input: g.usage.input,
      cached: g.usage.cached,
      output: g.usage.output,
      tools: g.output.tools,
    };
  });
}

/** A session listed in a scene (its start has no WORLD block) takes the scene's prompt; any other is parsed. */
export function extractWorld(session: ReducedSession, scenes: SceneInfo[] = []): WorldRecord {
  const { sessionId } = session;
  const gens = session.generations.filter((gen) => !isSideCall(gen) && !isFailedCall(gen));
  const listed = scenes.find((scene) => scene.sessions?.includes(sessionId));
  const { skill, prompt, dials } =
    listed?.skill && listed.prompt
      ? { skill: listed.skill, prompt: listed.prompt, dials: dialsOf(listed.prompt) }
      : parseSkillPrompt(session.firstUserTexts);
  // A human message before the first report (e.g. a start-up note) is part of the initial run, not an adjustment.
  const firstReport = gens.findIndex(isReport);
  if (firstReport === -1) throw new Error(`${sessionId}: no final report`);
  const arrivals = humanArrivals(gens).filter((i) => i > firstReport);
  const summaryIndex = lastReportIndex(gens, 0, arrivals[0] ?? gens.length);
  const summary = gens[summaryIndex];

  const adjustments = arrivals.map((start, k) => {
    const end = arrivals[k + 1] ?? gens.length;
    const report = lastReportIndex(gens, start, end);
    return {
      at: gens[start].startTime,
      message: arrivingText(gens[start])!,
      reportMarkdown: report === -1 ? '' : gens[report].output.text,
      figures: figuresFor(gens.slice(start, end)),
    };
  });

  return {
    sessionId,
    fingerprint: sceneFingerprint(skill, prompt),
    skill,
    prompt,
    dials,
    modelId: session.generations.find((gen) => gen.model)?.model ?? '',
    thinking: gens[0].reasoningEffort,
    startedAt: gens[0].startTime,
    summaryAt: summary.endTime,
    reportMarkdown: summary.output.text,
    figures: figuresFor(gens.slice(0, summaryIndex + 1)),
    adjustments,
    timeline: timelineFor(gens, arrivals),
  };
}
