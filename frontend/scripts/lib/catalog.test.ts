import { describe, expect, it } from 'vitest';
import type { Figures, ModelInfo, SceneInfo, WorldRecord } from '../../src/app/content/types.ts';
import { buildCatalog, type WorldMedia } from './catalog.ts';

const figures: Figures = {
  wallMs: 1, turns: 1, input: 1, cached: 0, output: 1, reasoning: 0, generationMs: 1, outputTps: 1, ttftMedianMs: null, tools: {},
};
const scenes: SceneInfo[] = [{ fingerprint: 'fp1', slug: 'lake', title: 'Lake', description: 'd', tags: [], cover: 's1' }];
const models: ModelInfo[] = [
  { id: 'm1', slug: 'm-one', name: 'M1', family: 'M', color: '#fff', logo: '/models/a.svg', maker: 'A', makerUrl: 'https://a.example/', hardware: 'h', recipe: 'https://github.com/x/r', huggingface: 'https://huggingface.co/x' },
  { id: 'm2', slug: 'm-two', name: 'M2', family: 'M', color: '#000', logo: '/models/b.svg', maker: 'B', makerUrl: 'https://b.example/', hardware: 'h', recipe: 'https://github.com/x/r', huggingface: 'https://huggingface.co/x' },
];
const record = (sessionId: string, over: Partial<WorldRecord> = {}): WorldRecord => ({
  sessionId, fingerprint: 'fp1', skill: 'world-taste', prompt: 'WORLD: lake', dials: null, modelId: 'm1', thinking: null,
  startedAt: '2026-12-01T10:00:00Z', summaryAt: '2026-12-01T11:00:00Z', reportMarkdown: '## Done', figures, adjustments: [],
  timeline: [{ t: 0, d: 1000, ttft: 50, phase: 0, input: 10, cached: 0, output: 5, tools: ['bash'] }], ...over,
});
const okMedia = (over: Partial<WorldMedia> = {}): WorldMedia => ({
  title: 'T', cameras: ['hero', 'wide'], hasVideo: true, hasPoster: true, hasWorld: true, ...over,
});

describe('buildCatalog', () => {
  it('lists a world only when it has a record and media', () => {
    const { catalog } = buildCatalog({
      scenes, models,
      records: [record('s1'), record('s2', { modelId: 'm2' })],
      media: new Map([['s1', okMedia()], ['s2', null]]),
    });
    expect(catalog.scenes[0].worlds.map((w) => w.sessionId)).toEqual(['s1']);
    expect(catalog.scenes[0].worlds[0].media.stills).toEqual({ hero: '/worlds/s1/stills/hero.webp', wide: '/worlds/s1/stills/wide.webp' });
  });

  it('links the timeline as its own file and keeps the calls out of the catalog', () => {
    const { catalog } = buildCatalog({ scenes, models, records: [record('s1')], media: new Map([['s1', okMedia()]]) });
    const world = catalog.scenes[0].worlds[0];
    expect(world.media.timeline).toBe('/timelines/s1.json');
    expect('timeline' in world).toBe(false);
  });

  it.each([
    ['hasVideo', 'video.mp4'],
    ['hasPoster', 'poster.webp'],
    ['hasWorld', 'world/index.html'],
  ] as const)('fails when %s is false, naming the session and file', (flag, file) => {
    expect(() =>
      buildCatalog({ scenes, models, records: [record('s1')], media: new Map([['s1', okMedia({ [flag]: false })]]) }),
    ).toThrow(new RegExp(`s1.*${file.replace('.', '\\.')}`));
  });

  it('keeps the later run of the same model and scene, warning about the other', () => {
    const { catalog, warnings } = buildCatalog({
      scenes, models,
      records: [record('old', { startedAt: '2026-12-01T00:00:00Z' }), record('new', { startedAt: '2026-12-02T00:00:00Z' })],
      media: new Map([['old', okMedia()], ['new', okMedia()]]),
    });
    expect(catalog.scenes[0].worlds.map((w) => w.sessionId)).toEqual(['new']);
    expect(warnings.join()).toContain('old');
  });

  it("fails on a scene order entry that names no world of the scene, naming it and scenes.json", () => {
    const build = (order: string[]) =>
      buildCatalog({
        scenes: [{ ...scenes[0], order }], models,
        records: [record('s1'), record('s2', { modelId: 'm2' })],
        media: new Map([['s1', okMedia()], ['s2', okMedia()]]),
      });
    expect(build(['m-two', 'm-one']).catalog.scenes[0].order).toEqual(['m-two', 'm-one']);
    expect(() => build(['m-two', 'm-tree'])).toThrow(/lake.*m-tree.*content\/scenes\.json/);
  });

  it('fails on an unknown model or scene', () => {
    const media = new Map([['s1', okMedia()]]);
    expect(() => buildCatalog({ scenes, models, records: [record('s1', { modelId: 'x' })], media })).toThrow(/models\.json/);
    expect(() => buildCatalog({ scenes, models, records: [record('s1', { fingerprint: 'zz' })], media })).toThrow(/scenes\.json/);
  });

  it('renders Markdown with raw HTML escaped and unsafe links dropped', () => {
    const { catalog } = buildCatalog({
      scenes, models,
      records: [record('s1', { reportMarkdown: '## Done\n\n<script>x</script> on <local server>\n\nsee [a](javascript:alert(1)) and [b](https://threejs.org)' })],
      media: new Map([['s1', okMedia()]]),
    });
    const html = catalog.scenes[0].worlds[0].reportHtml;
    expect(html).toContain('<h2>Done</h2>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;local server&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="https://threejs.org"');
  });

  it('orders worlds newest first and marks exactly one as new', () => {
    const { catalog } = buildCatalog({
      scenes, models,
      records: [record('a', { startedAt: '2026-12-01T00:00:00Z' }), record('b', { modelId: 'm2', startedAt: '2026-12-03T00:00:00Z' })],
      media: new Map([['a', okMedia()], ['b', okMedia()]]),
    });
    const worlds = catalog.scenes[0].worlds;
    expect(worlds.map((w) => w.sessionId)).toEqual(['b', 'a']);
    expect(worlds.filter((w) => w.isNew).map((w) => w.sessionId)).toEqual(['b']);
    expect(catalog.scenes[0].updatedAt).toBe('2026-12-03T00:00:00Z');
  });
});
