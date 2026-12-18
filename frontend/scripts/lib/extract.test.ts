import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  extractWorld,
  figuresFor,
  HARNESS_NOTICES,
  humanText,
  isInjected,
  isSideCall,
  isSubstantial,
  parseSkillPrompt,
  sceneFingerprint,
} from './extract.ts';
import type { SceneInfo } from '../../src/app/content/types.ts';
import type { ReducedGeneration, ReducedSession } from './reduce.ts';

const header = '[IMPORTANT: User invoked the "world-taste" skill; follow its instructions. Full skill below.]';
const block = 'WORLD:      a cabin on a lake\nTIME:       sunset\nDIALS:      REALISM 7 · DENSITY 7 · LIFE 6';
const template = 'WORLD:      <the place, in one line>\nDIALS:      REALISM <n> · DENSITY <n> · LIFE <n>';
const skillBody = `<system-reminder>\nToday: 2026-12-01\n</system-reminder>\n${header}\n\n# world-taste\n\n\`\`\`\n${template}\n\`\`\`\nmore skill text`;
/** A skill invoked mid-session, as the reducer keeps it: the header line, then `User:` and the human's text. */
const debugHeader = '[IMPORTANT: User invoked the "systematic-debugging" skill; follow its instructions. Full skill below.]';
const REMINDER = '<system-reminder>\nToday\n</system-reminder>';
const REPORT = `## Done\n\n- built the cabin\n- tuned the water`;
const LONG = 'x'.repeat(400);

let clock = 0;
const gen = (over: Partial<ReducedGeneration> = {}): ReducedGeneration => {
  const start = Date.UTC(2026, 11, 1, 10, 0, clock);
  clock += 10;
  return {
    startTime: new Date(start).toISOString(),
    endTime: new Date(start + 2000).toISOString(),
    latencyMs: 2000,
    ttftMs: 100,
    model: 'GLM-5.3-Flash-EXL3',
    reasoningEffort: 'high',
    usage: { input: 1000, output: 100, cached: 500, reasoning: 20 },
    newUser: [REMINDER],
    output: { text: '', tools: ['bash'] },
    ...over,
  };
};
const session = (generations: ReducedGeneration[]): ReducedSession => ({
  sessionId: 's1',
  firstUserTexts: [`${header}\n\n${block}`],
  generations,
});

describe('parseSkillPrompt', () => {
  it('reads the live format: the prompt after the last "User:" in the skill message', () => {
    const texts = ['<EXTREMELY_IMPORTANT>bootstrap</EXTREMELY_IMPORTANT>', `${skillBody}\nUser: ${block}\n`];
    expect(parseSkillPrompt(texts)).toEqual({ skill: 'world-taste', prompt: block, dials: 'REALISM 7 · DENSITY 7 · LIFE 6' });
  });

  it('reads the recorded fixture format: header, blank line, block, no "User:"', () => {
    expect(parseSkillPrompt([`${header}\n\n${block}`])).toEqual({
      skill: 'world-taste',
      prompt: block,
      dials: 'REALISM 7 · DENSITY 7 · LIFE 6',
    });
  });

  it('gives null dials when the prompt has no DIALS: line', () => {
    expect(parseSkillPrompt([`${skillBody}\nUser: WORLD: a cabin\nTIME: dusk`]).dials).toBeNull();
  });

  it('throws when there is no world skill prompt', () => {
    expect(() => parseSkillPrompt(['hello'])).toThrow();
    expect(() => parseSkillPrompt([skillBody])).toThrow(); // bare invocation: only the template
    expect(() => parseSkillPrompt([`${skillBody}\nUser: make it pretty`])).toThrow();
  });
});

describe('sceneFingerprint', () => {
  it('is the first 12 hex of sha256(skill + "\\n" + whitespace-normalised prompt)', () => {
    const expected = createHash('sha256').update('world-taste\nWORLD: a b DIALS: c').digest('hex').slice(0, 12);
    expect(sceneFingerprint('world-taste', '  WORLD:   a\n  b\nDIALS:\t c ')).toBe(expected);
  });

  it('ignores whitespace differences but not the skill', () => {
    expect(sceneFingerprint('s', 'WORLD: a  b')).toBe(sceneFingerprint('s', 'WORLD: a\nb'));
    expect(sceneFingerprint('s', 'WORLD: a')).not.toBe(sceneFingerprint('t', 'WORLD: a'));
  });
});

describe('humanText', () => {
  it.each([
    '<system-reminder>\nx\n</system-reminder>',
    '  <system-notice>job done</system-notice>',
    '<system-injection>continue</system-injection>',
    '<recap>\nstepped away\n</recap>',
    '<goal_context>g</goal_context>',
    '<handoff>\nsummary\n</handoff>',
    '<system-reminder>a</system-reminder>\n<system-notice kind="bg">b</system-notice>\n',
    '<outer>\n<inner>x</inner>\n</outer>',
    '',
    '   \n ',
  ])('is null for wholly injected text %j', (text) => {
    expect(humanText(text)).toBeNull();
    expect(isInjected(text)).toBe(true);
  });

  it('keeps the human text around stripped blocks', () => {
    expect(humanText('<system-reminder>\nToday\n</system-reminder>\n  make the water calmer \n')).toBe('make the water calmer');
    expect(humanText('fix <recap>x</recap>the sky')).toBe('fix the sky');
    expect(isInjected('adjust this error in the terrain')).toBe(false);
  });

  it('keeps only the text after the last "User:" for a skill invocation', () => {
    expect(humanText(`${debugHeader}\n\nUser: fix the sky seam <b>now</b>`)).toBe('fix the sky seam <b>now</b>');
  });

  it('drops a tag block whose closing tag the reducer cut off (01a285e1@92: a reviewer notice over 4000 chars)', () => {
    const cut = '<system-notice>\nBackground job PlainEgret has completed.\n<task-result id="PlainEgret">\n<output>\n## Visual QA';
    expect(humanText(cut)).toBeNull();
    expect(humanText(`fix the sky\n${cut}`)).toBe('fix the sky');
  });

  it("drops the harness's attached-image note and its <IMG/> marker (01a2894d@15:40)", () => {
    const text =
      'The user attached an image as `$$IMG2$$` in their visible message.\n\n' +
      'Source path: `~/Desktop/Screenshot 2026-12-18 at 16.38.21.png`\n\n' +
      'The image is attached to this message — do not `read` the file just to view it again. Use the source path with file tools only when you need the file\'s bytes.\n\n' +
      'better but still some clipping  <IMG id="2" size="230x301" path="~/Desktop/Screenshot 2026-12-18 at 16.38.21.png"/>';
    expect(humanText(text)).toBe('better but still some clipping');
  });

  it('is null for a skill invocation with no "User:" text', () => {
    expect(humanText(debugHeader)).toBeNull();
    expect(humanText(`${debugHeader}\n\nUser:  `)).toBeNull();
  });

  // One test per harness notice, each from real fixture text.
  it.each([
    ['01a237fb@9', 'Attached image(s) from tool result:'],
    ['01a23bab@282', 'Supervised process world-dev failed with exit code 143.'],
  ])('drops the harness notice seen at %s', (_where, text) => {
    expect(HARNESS_NOTICES.some((notice) => notice.test(text))).toBe(true);
    expect(humanText(text)).toBeNull();
    expect(humanText(`${text}\nbut keep this`)).toBe('but keep this');
  });
});

describe('isSideCall', () => {
  it.each([
    '<title-request>\nName this session\n</title-request>',
    '  <composer-prediction>\nPredict\n</composer-prediction>',
    '<recap>\nUser stepped away; returning.\n</recap>',
    '<critical>\nWrite a handoff document for another instance of yourself.\n</critical>',
    '<conversation>\nthe transcript so far\n</conversation>',
    '<\u200b｜begin▁of▁sentence｜><\u200b｜User｜>the transcript so far',
  ])(
    'is true when a new user message starts with %j',
    (text) => expect(isSideCall(gen({ newUser: [REMINDER, text] }))).toBe(true),
  );

  it('is false otherwise', () => {
    expect(isSideCall(gen({ newUser: [REMINDER, 'see <title-request>'] }))).toBe(false);
    expect(isSideCall(gen({ newUser: [] }))).toBe(false);
    expect(isSideCall(gen({ newUser: ['<critical>\nDo not delete files\n</critical>'] }))).toBe(false);
  });
});

describe('isSubstantial', () => {
  it('is true at 400 characters or more', () => {
    expect(isSubstantial(LONG)).toBe(true);
    expect(isSubstantial(LONG.slice(1))).toBe(false);
  });

  it.each(['# Title', 'intro\n## Done', '- item', '* item', '1. step', '2) step', '| a | b |'])(
    'is true for Markdown structure %j',
    (text) => expect(isSubstantial(text)).toBe(true),
  );

  it.each(['Dev server kept running.', 'Nothing left on the plan', '#hashtag', '-dash'])(
    'is false for the short note %j',
    (text) => expect(isSubstantial(text)).toBe(false),
  );
});

describe('figuresFor', () => {
  it('sums tokens and latency, times the wall clock, and counts tools', () => {
    const gens = [
      gen({ output: { text: '', tools: ['bash', 'read'] }, ttftMs: 300 }),
      gen({ output: { text: '', tools: ['bash'] }, ttftMs: null }),
      gen({ output: { text: REPORT, tools: [] }, ttftMs: 100, latencyMs: 4000 }),
    ];
    const wall = Date.parse(gens[2].endTime) - Date.parse(gens[0].startTime);
    expect(figuresFor(gens)).toEqual({
      wallMs: wall,
      turns: 3,
      input: 3000,
      cached: 1500,
      output: 300,
      reasoning: 60,
      generationMs: 8000,
      outputTps: 37.5,
      ttftMedianMs: 200,
      tools: { bash: 2, read: 1 },
    });
  });

  it('rounds tok/s to one decimal and takes the middle ttft of an odd count', () => {
    const gens = [gen({ ttftMs: 5, latencyMs: 3000 }), gen({ ttftMs: 1, latencyMs: 0 }), gen({ ttftMs: 9, latencyMs: 0 })];
    const figures = figuresFor(gens);
    expect(figures.outputTps).toBe(100); // 300 / 3 s
    expect(figuresFor([gen({ latencyMs: 3000 })]).outputTps).toBe(33.3);
    expect(figures.ttftMedianMs).toBe(5);
  });

  it('gives a null median ttft when none is known', () => {
    expect(figuresFor([gen({ ttftMs: null })]).ttftMedianMs).toBeNull();
  });
});

describe('extractWorld', () => {
  it('takes the last substantial text-only output as the report when no human arrives', () => {
    const gens = [
      gen({ newUser: [REMINDER, `${header}\n\nUser: ${block}`] }),
      gen({ output: { text: REPORT, tools: [] } }),
      gen({ output: { text: 'Dev server kept running.', tools: [] } }),
    ];
    const world = extractWorld(session(gens));
    expect(world).toMatchObject({
      sessionId: 's1',
      fingerprint: sceneFingerprint('world-taste', block),
      skill: 'world-taste',
      prompt: block,
      dials: 'REALISM 7 · DENSITY 7 · LIFE 6',
      modelId: 'GLM-5.3-Flash-EXL3',
      thinking: 'high',
      startedAt: gens[0].startTime,
      summaryAt: gens[1].endTime,
      reportMarkdown: REPORT,
      adjustments: [],
    });
    expect(world.figures).toEqual(figuresFor(gens.slice(0, 2)));
  });

  it('ignores a substantial output that also called tools', () => {
    const gens = [gen({ output: { text: REPORT, tools: [] } }), gen({ output: { text: LONG, tools: ['bash'] } })];
    expect(extractWorld(session(gens)).reportMarkdown).toBe(REPORT);
  });

  it('folds a human message that arrives before the first report into the initial run (01a285e1@1: a start-up note)', () => {
    const gens = [
      gen(),
      gen({ newUser: ['use another vite port'] }), // 1: before any report: part of the initial run
      gen({ output: { text: 'short note', tools: [] } }),
      gen({ newUser: [], output: { text: REPORT, tools: [] } }),
      gen({ newUser: ['fix the seam'] }), // 4: the first adjustment
    ];
    const world = extractWorld(session(gens));
    expect(world.reportMarkdown).toBe(REPORT);
    expect(world.figures).toEqual(figuresFor(gens.slice(0, 4)));
    expect(world.adjustments.map((a) => a.message)).toEqual(['fix the seam']);
    expect(world.timeline.map((c) => c.phase)).toEqual([0, 0, 0, 0, 1]);
  });

  it('throws, naming the session, when the session has no substantial text at all', () => {
    expect(() => extractWorld(session([gen(), gen({ newUser: ['hello?'] })]))).toThrow('s1: no final report');
  });

  it('drops side calls before any rule: not turns, tokens, arrivals or summaries', () => {
    const gens = [
      gen(),
      gen({ newUser: ['<title-request>\nName this\n</title-request>'], output: { text: LONG, tools: [] } }),
      gen({ output: { text: REPORT, tools: [] } }),
      gen({ newUser: ['<composer-prediction>\nPredict\n</composer-prediction>'], output: { text: LONG, tools: [] } }),
    ];
    const world = extractWorld(session(gens));
    expect(world.reportMarkdown).toBe(REPORT);
    expect(world.figures).toEqual(figuresFor([gens[0], gens[2]]));
    expect(world.adjustments).toEqual([]);
  });

  it('records each human arrival as an adjustment with its window report and figures', () => {
    const gens = [
      gen(),
      gen({ output: { text: REPORT, tools: [] } }),
      gen({ newUser: ['Attached image(s) from tool result:'] }),
      gen({ newUser: ['fix the seam', REMINDER] }), // 3: arrival, a reminder appended after the human text
      gen({ newUser: [] }),
      gen({ newUser: [REMINDER], output: { text: `## Seam\n\nRoot cause`, tools: [] } }),
      gen({ newUser: ['<recap>\nback\n</recap>'], output: { text: 'short', tools: [] } }), // 6: side call, dropped
      gen({ newUser: [`${debugHeader}\n\nUser: now the hills`, 'and the sky'] }), // 7: arrival, two human texts
      gen({ newUser: ['Attached image(s) from tool result:'] }),
    ];
    const world = extractWorld(session(gens));
    expect(world.adjustments).toEqual([
      { at: gens[3].startTime, message: 'fix the seam', reportMarkdown: '## Seam\n\nRoot cause', figures: figuresFor(gens.slice(3, 6)) },
      { at: gens[7].startTime, message: 'now the hills\n\nand the sky', reportMarkdown: '', figures: figuresFor(gens.slice(7)) },
    ]);
  });

  it('puts every call on the session clock, phased by human arrivals', () => {
    const gens = [
      gen(),
      gen({ output: { text: REPORT, tools: [] } }),
      gen({ newUser: ['fix the seam'] }), // 2: arrival → phase 1
      gen({ newUser: [] }),
      gen({ newUser: ['now the hills'], ttftMs: null }), // 4: arrival → phase 2
    ];
    const { timeline } = extractWorld(session(gens));
    expect(timeline.map((c) => c.phase)).toEqual([0, 0, 1, 1, 2]);
    expect(timeline.map((c) => c.t)).toEqual([0, 10000, 20000, 30000, 40000]);
    expect(timeline[0]).toEqual({ t: 0, d: 2000, ttft: 100, phase: 0, input: 1000, cached: 500, output: 100, tools: ['bash'] });
    expect(timeline[1].tools).toEqual([]);
    expect(timeline[4].ttft).toBeNull();
  });

  it('counts a repeated human text again, and never treats generation 0 (the start prompt) as an arrival', () => {
    const gens = [
      gen({ newUser: ['build it'], output: { text: REPORT, tools: [] } }),
      gen({ newUser: ['again'] }),
      gen({ newUser: ['again'] }),
    ];
    expect(extractWorld(session(gens)).adjustments.map((a) => a.message)).toEqual(['again', 'again']);
  });

  it('takes the first model Langfuse recorded when earlier calls were logged without one', () => {
    const gens = [gen({ model: '' }), gen({ model: 'DeepSeek-V4.1-Flash-1214-DERISKED', output: { text: REPORT, tools: [] } })];
    expect(extractWorld(session(gens)).modelId).toBe('DeepSeek-V4.1-Flash-1214-DERISKED');
  });

  it('takes the model from a side call when only side calls recorded it (they run on the same model)', () => {
    const gens = [
      gen({ model: '', output: { text: REPORT, tools: [] } }),
      gen({ model: 'DeepSeek-V4.1-Flash-1214-DERISKED', newUser: ['<recap>\nback\n</recap>'] }),
    ];
    expect(extractWorld(session(gens)).modelId).toBe('DeepSeek-V4.1-Flash-1214-DERISKED');
  });

  it('drops failed calls (no input, no output): not turns, arrivals or adjustments', () => {
    const failed = { usage: { input: 0, output: 0, cached: 0, reasoning: 0 }, output: { text: '', tools: [] } };
    const gens = [
      gen({ output: { text: REPORT, tools: [] } }),
      gen({ ...failed, newUser: ['fix the stars'] }),
      gen({ ...failed, newUser: ['fix the stars'] }),
      gen({ newUser: ['fix the stars, golden'] }),
    ];
    const world = extractWorld(session(gens));
    expect(world.figures.turns).toBe(1);
    expect(world.adjustments.map((a) => a.message)).toEqual(['fix the stars, golden']);
    expect(world.timeline.length).toBe(2);
  });

  it("takes a listed session's prompt from its scene when its start has no WORLD block (a one-line brief)", () => {
    const brief: ReducedSession = {
      sessionId: 's1',
      firstUserTexts: [`${header}\n\nUser: a cozy cabin by a lake, realism 7`],
      generations: [gen({ output: { text: REPORT, tools: [] } })],
    };
    const scene: SceneInfo = {
      fingerprint: sceneFingerprint('world-taste', block),
      slug: 'lake',
      title: 'Lake',
      description: 'd',
      tags: [],
      cover: 's1',
      skill: 'world-taste',
      prompt: block,
      sessions: ['s1'],
    };
    expect(() => extractWorld(brief)).toThrow('no world skill prompt');
    expect(() => extractWorld(brief, [{ ...scene, sessions: ['other'] }])).toThrow('no world skill prompt');
    expect(extractWorld(brief, [scene])).toMatchObject({
      fingerprint: scene.fingerprint,
      skill: 'world-taste',
      prompt: block,
      dials: 'REALISM 7 · DENSITY 7 · LIFE 6',
      reportMarkdown: REPORT,
    });
  });
});

const FIXTURES = join(import.meta.dirname, '..', 'fixtures');
const fixture = (id: string): ReducedSession => JSON.parse(readFileSync(join(FIXTURES, `${id}.json`), 'utf8'));
const GLM = '01a23d20-0006-754d-9e83-4b5bbaaec046';
const DEEPSEEK = '01a23d72-e18b-7742-a310-d59ae8003dc2';
const ALL = ['01a237fb-7cca-7147-9ccd-d8d03157eb51', '01a23bab-f8c7-72ec-9433-67627e7c8f6d', GLM, DEEPSEEK];

describe('fixtures', () => {
  it('GLM (compacted): the prompt, dials, thinking and report still come out, with no adjustments', () => {
    const world = extractWorld(fixture(GLM));
    expect(world.skill).toBe('world-taste');
    expect(world.prompt.startsWith('WORLD:')).toBe(true);
    expect(world.dials).toBe('REALISM 7 · DENSITY 7 · LIFE 6');
    expect(world.thinking).toBe('high');
    expect(world.reportMarkdown).toContain('Known deltas');
    expect(world.adjustments.length).toBe(0);
  });

  it('DeepSeek: the terrain adjustment is found and its last report names the root cause', () => {
    const world = extractWorld(fixture(DEEPSEEK));
    expect(world.adjustments.length).toBeGreaterThanOrEqual(1);
    expect(world.adjustments[0].message).toContain('adjust this error in the terrain');
    expect(world.adjustments.at(-1)!.reportMarkdown).toContain('Root cause');
  });

  it('all four share one scene fingerprint', () => {
    const prints = ALL.map((id) => {
      const { skill, prompt } = parseSkillPrompt(fixture(id).firstUserTexts);
      return sceneFingerprint(skill, prompt);
    });
    expect(new Set(prints).size).toBe(1);
  });

  it.each(ALL)('%s has positive wall time and turns', (id) => {
    const { figures } = extractWorld(fixture(id));
    expect(figures.wallMs).toBeGreaterThan(0);
    expect(figures.turns).toBeGreaterThan(0);
  });
});
