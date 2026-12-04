import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clean, findLeaks } from './clean.ts';
import { extractWorld } from './extract.ts';
import type { ReducedSession } from './reduce.ts';

/** Input → expected `clean()` output, one row per rule, in the order the rules run. */
const CASES: [string, string][] = [
  // home directories
  ['/Users/bsantanna/dev/x/y.ts', '~/dev/x/y.ts'],
  ['/home/alice/a', '~/a'],
  ['C:\\Users\\Bob\\a', '~\\a'],
  ['see /Users/bob, then /home/first.last.', 'see ~, then ~.'],
  // temp and working paths
  ['/private/tmp/debug/cabin-lake/src/main.js', 'cabin-lake/src/main.js'],
  ['/tmp/debug/x', 'x'],
  ['/tmp/foo', '…/foo'],
  // local servers
  ['open http://localhost:5173/?hud=0 now', 'open <local server> now'],
  ['127.0.0.1:8080', '<local server>'],
  ['0.0.0.0:3000', '<local server>'],
  ['192.168.1.20:11434', '<local server>'],
  ['curl http://[::1]:8080/x and ::1 too', 'curl <local server> and <local server> too'],
  ['http://[fe80::1ff:fe23:4567:890a]:3000/ or fd12:3456:789a::1', '<local server> or <local server>'],
  // internal hosts
  ['https://langfuse.btech.software/x', '<internal host>'],
  ['via llm-gw-eu.btech.software today', 'via <internal host> today'],
  ['curl http://mac-mini.local:8080/x or host.docker.internal', 'curl <internal host> or <internal host>'],
  // process ids
  ['killed pid 58300 and restarted', 'killed and restarted'],
  ['kept `world-dev` (pid 96184) at port 5173', 'kept `world-dev` at port 5173'],
  // secrets
  ['key sk-abc123def456ghi789jkl0 set', 'key <redacted> set'],
  ['pk-lf-6f38a1c2-1b2c-4d5e-8f90-a1b2c3d4e5f6', '<redacted>'],
  ['Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc', 'Authorization: <redacted>'],
  ['blob QWxhZGRpbjpvcGVuIHNlc2FtZQ9xYmFzZTY0c2VjcmV0 end', 'blob <redacted> end'],
  ['LANGFUSE_SECRET_KEY=abc123', 'LANGFUSE_SECRET_KEY=<redacted>'],
  ['password: "hunter2" and access_token=\'x9y8z7\'', 'password: "<redacted>" and access_token=\'<redacted>\''],
  ['set apikey=K3yVal, api_key: abc1, TOKEN=zz9, secret=s3, client_secret: cs-42', 'set apikey=<redacted>, api_key: <redacted>, TOKEN=<redacted>, secret=<redacted>, client_secret: <redacted>'],
  // e-mail addresses
  ['mail a.b@c.io please', 'mail <email> please'],
  // harness image markers
  ['too steep... [Image #1, 1568x980]', 'too steep... [image]'],
];

describe('clean', () => {
  it.each(CASES)('%s', (input, expected) => {
    expect(clean(input)).toBe(expected);
  });

  it('leaves ordinary text alone', () => {
    const text = 'Built `src/world.js`; commit 3f9a2b1c0d4e5f60718293a4b5c6d7e8f9a0b1c2, three@0.170.0, rapid 5 fps.';
    expect(clean(text)).toBe(text);
  });

  it('leaves token counts, settings and env references alone', () => {
    const text = 'output tokens: 12345, max_token: 4096, tokenizer: bpe, token: 1.2M, key=$LANGFUSE_API_KEY, local var a.b';
    expect(clean(text)).toBe(text);
  });

  it('accepts extra internal hosts', () => {
    const extra = [/\b[\w.-]*corp\.example\b/];
    expect(clean('see https://langfuse.corp.example/p/1 and corp.example', { extraInternalHosts: extra })).toBe(
      'see <internal host> and <internal host>',
    );
    expect(clean('corp.example')).toBe('corp.example');
  });
});

describe('clean inside Markdown', () => {
  it('keeps a link text and target shape', () => {
    expect(clean('[run](/Users/bsantanna/x/report.md)')).toBe('[run](~/x/report.md)');
  });

  it('keeps a code span balanced', () => {
    expect(clean('`cd /Users/bsantanna/dev`')).toBe('`cd ~/dev`');
  });

  it('keeps a table row column count', () => {
    const row = '| dev server | http://localhost:5173/ | (pid 58300) |';
    const out = clean(row);
    expect(out).toBe('| dev server | <local server> | |');
    expect(out.split('|').length).toBe(row.split('|').length);
  });

  it('keeps fences balanced', () => {
    const md = '```sh\ncd /private/tmp/debug/cabin\npnpm dev --host 0.0.0.0\n```';
    const out = clean(md);
    expect(out).toBe('```sh\ncd cabin\npnpm dev --host <local server>\n```');
    expect(out.split('`').length).toBe(md.split('`').length);
  });
});

describe('findLeaks', () => {
  it.each(CASES)('flags %s before cleaning', (input) => {
    expect(findLeaks(input)).not.toEqual([]);
  });

  it.each(CASES)('finds nothing after cleaning %s', (input) => {
    expect(findLeaks(clean(input))).toEqual([]);
  });

  it('reports the offending matches', () => {
    expect(findLeaks('/Users/bob')).toEqual(['/Users/bob']);
    expect(findLeaks('see http://localhost:5173 or a@b.io')).toEqual(['a@b.io', 'http://localhost:5173']);
  });

  it('does not flag the placeholders clean writes', () => {
    expect(findLeaks('<local server> <internal host> <redacted> <email> [image] ~/x …/y')).toEqual([]);
  });

  it('uses the extra internal hosts', () => {
    expect(findLeaks('api.corp.example')).toEqual([]);
    expect(findLeaks('api.corp.example', { extraInternalHosts: [/\b[\w.-]*corp\.example\b/] })).toEqual(['api.corp.example']);
  });
});

describe('fixtures', () => {
  const FIXTURES = join(import.meta.dirname, '..', 'fixtures');
  const corp = { extraInternalHosts: [/\b[\w.-]*corp\.example\b/] };
  const ids = readdirSync(FIXTURES).filter((name) => name.endsWith('.json'));

  it.each(ids)('%s publishes no leaks', (name) => {
    const world = extractWorld(JSON.parse(readFileSync(join(FIXTURES, name), 'utf8')) as ReducedSession);
    const published = [
      world.prompt,
      world.reportMarkdown,
      ...world.adjustments.flatMap((adjustment) => [adjustment.message, adjustment.reportMarkdown]),
    ];
    for (const text of published) expect(findLeaks(clean(text, corp), corp)).toEqual([]);
  });

  it('cleans the fixture paths, servers, pids and image markers', () => {
    const texts = ids.flatMap((name) => {
      const world = extractWorld(JSON.parse(readFileSync(join(FIXTURES, name), 'utf8')) as ReducedSession);
      return [world.reportMarkdown, ...world.adjustments.flatMap((a) => [a.message, a.reportMarkdown])];
    });
    const raw = texts.join('\n');
    expect(raw).toMatch(/\/tmp\/debug\/cabin|localhost:5173|pid 96180|\[Image #1/);
    const cleaned = clean(raw, corp);
    expect(cleaned).toContain('Built at `cabin`');
    expect(cleaned).toContain('`<local server>`');
    expect(cleaned).toContain('`world-dev` at');
    expect(cleaned).toContain('[image] [image]');
  });
});

/** Fix round 1: [finding id, input, expected `clean()` output]. Each input must be flagged raw and clean after. */
const FIX1_LEAKS: [string, string, string][] = [
  ['C1', 'open file:///Users/bsantanna/dev/cabin/index.html', 'open ~/dev/cabin/index.html'],
  ['C1', 'Failed to resolve /@fs/Users/bsantanna/dev/cabin/src/main.js', 'Failed to resolve /@fs/~/dev/cabin/src/main.js'],
  ['C1', 'open file:///private/tmp/debug/cabin/index.html', 'open cabin/index.html'],
  ['C1', 'open file:///home/alice/a.html or /@fs/home/alice/b.js', 'open ~/a.html or /@fs/~/b.js'],
  ['C1', 'http://localhost:5173/@fs/private/tmp/debug/cabin/x.js', '<local server>'],
  ['I2', 'blob QWxh/ZGRpbjpvcGVuIHNlc2FtZQ9xYmFzZTY0c2VjcmV0abc end', 'blob <redacted> end'],
  ['I3', 'password: hunter2!', 'password: <redacted>'],
  ['I3', '"token": "abc123def"', '"token": "<redacted>"'],
  ['I5', 'https://Langfuse.BTech.Software/x', '<internal host>'],
  ['M1', 'see btech.software docs', 'see <internal host> docs'],
  ['M2', 'C:\\users\\bob\\a', '~\\a'],
  ['M3', 'password: "it\'s-S3cret"', 'password: "<redacted>"'],
  ['M3', 'token=ab,cd', 'token=<redacted>'],
  ['M4', 'PRIVATE_KEY=abc123', 'PRIVATE_KEY=<redacted>'],
  ['M4', 'Authorization: Basic dXNlcjpwYXNzd29yZA==', 'Authorization: <redacted>'],
  ['M4', 'run --password hunter2 --token abc123def', 'run --password <redacted> --token <redacted>'],
  ['M5', 'http://169.254.169.254/latest', '<local server>'],
  ['M5', 'http://100.101.102.103:8080/', '<local server>'],
  ['M5', 'http://[::]:3000', '<local server>'],
  ['M5', 'mini.tail1234.ts.net, nas.lan and printer.home.arpa', '<internal host>, <internal host> and <internal host>'],
  ['M6', 'the server (pid 58300, port 5173)', 'the server (port 5173)'],
  ['M6', 'the server (port 5173, pid 58300)', 'the server (port 5173)'],
];

/** Fix round 1: [finding id, input] that must come out of `clean()` unchanged and not be flagged. */
const FIX1_GARBLE: [string, string][] = [
  ['I2', 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js'],
  ['I3', '**Secret:** a hidden cove'],
  ['I3', 'The secret: the lake glows'],
  ['I3', 'Secret:\nThe cabin glows'],
  ['I4', 'edit .env.local and .env.internal'],
  ['M4', 'use the --token flag'],
  ['M4', 'Basic lighting works; Bearer authentication is next'],
  ['M5', 'public 100.200.1.1 stays'],
];

describe('fix round 1', () => {
  it.each(FIX1_LEAKS)('%s cleans %s', (_id, input, expected) => {
    expect(clean(input)).toBe(expected);
  });

  it.each(FIX1_LEAKS)('%s flags %s raw and passes after', (_id, input) => {
    expect(findLeaks(input)).not.toEqual([]);
    expect(findLeaks(clean(input))).toEqual([]);
  });

  it.each(FIX1_GARBLE)('%s leaves %s unchanged', (_id, input) => {
    expect(clean(input)).toBe(input);
    expect(findLeaks(input)).toEqual([]);
  });

  it('I1 merges extra internal hosts with the defaults; an empty list keeps them', () => {
    const text = 'langfuse.btech.software and api.corp.example';
    expect(clean(text, { extraInternalHosts: [] })).toBe('<internal host> and api.corp.example');
    expect(clean(text, { extraInternalHosts: [/\b[\w.-]*corp\.example\b/] })).toBe('<internal host> and <internal host>');
    expect(findLeaks(text, { extraInternalHosts: [] })).toEqual(['langfuse.btech.software']);
  });

  it('C1 backstop: findLeaks flags a home path the clean rules do not rewrite', () => {
    const text = 'x-/home/bob/a';
    expect(clean(text)).toBe(text);
    expect(findLeaks(text)).toEqual(['/home/bob']);
  });

  it('C1 backstop never flags placeholders or ~/', () => {
    expect(findLeaks('~/dev ~\\a /@fs/~/b <local server> …/x https://example.com/home/page')).toEqual([]);
  });
});

/** Fix round 2: [finding id, input, expected `clean()` output]. Each input must be flagged raw and clean after. */
const FIX2_LEAKS: [string, string, string][] = [
  ['R2-C1', 'key j1eD4LaB+WAnkQwnSvTN5jorgmUtL1miE6iuxqZ/ppjR', 'key <redacted>'],
  ['R2-C1', 'KaieV/UlufxHEekJT7NE5m0PjM0BUUUHFTXZOr6Uj4b9', '<redacted>'],
  ['R2-C1', 'wwx7rkkGI9kFHMc20IXs1jdINlotjsfN4Mk4fnBI/hfm', '<redacted>'],
  ['R2-pw', '**Password:** S3cr3t!', '**Password:** <redacted>'],
  ['R2-file', 'FILE:///Users/Bob/x', '~/x'],
];

/** Fix round 2: CDN and module paths, and emphasised prose, that must stay unchanged and unflagged. */
const FIX2_GARBLE: [string, string][] = [
  ['R2-C1', 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js'],
  ['R2-C1', 'https://unpkg.com/three@0.170.0/examples/jsm/controls/OrbitControls.js'],
  ['R2-C1', 'import from node_modules/three/examples/jsm/postprocessing/EffectComposer.js'],
  ['R2-C1', 'see three/examples/jsm/postprocessing/UnrealBloomPass/OutputPass/RenderPass'],
  ['R2-pw', '**Password:** keep it simple'],
  ['R2-C1', 'assets/textures/Grass02Diffuse/normals/roughness/ao'],
  ['R2-C1', 'src/components/HUDOverlay/sceneSetup/director'],
  ['R2-C1', 'packages/core/src/renderer/webgpu/WebGPURenderer'],
];

/** mulberry32: a small fixed-seed PRNG, so the property test is reproducible. */
function prng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** 2,000 random base64 runs of 40 and 44 characters, each with one to three `/` forced in at random positions. */
function randomBase64Runs(): string[] {
  const random = prng(20261204);
  const pick = (n: number) => Math.floor(random() * n);
  return Array.from({ length: 2000 }, (_, i) => {
    const length = i % 2 ? 44 : 40;
    const chars = Array.from({ length }, () => BASE64[pick(64)]);
    for (let k = 1 + pick(3); k > 0; k--) chars[pick(length)] = '/';
    return chars.join('');
  });
}

describe('fix round 2', () => {
  it.each(FIX2_LEAKS)('%s cleans %s', (_id, input, expected) => {
    expect(clean(input)).toBe(expected);
  });

  it.each(FIX2_LEAKS)('%s flags %s raw and passes after', (_id, input) => {
    expect(findLeaks(input)).not.toEqual([]);
    expect(findLeaks(clean(input))).toEqual([]);
  });

  it.each(FIX2_GARBLE)('%s leaves %s unchanged', (_id, input) => {
    expect(clean(input)).toBe(input);
    expect(findLeaks(input)).toEqual([]);
  });

  it('R2-C1 property: 2,000 seeded random base64 runs with a / are flagged raw and clean after', () => {
    const missed = randomBase64Runs().filter((raw) => findLeaks(raw).length === 0 || findLeaks(clean(raw)).length > 0);
    expect(missed).toEqual([]);
  });
});

/** Fix round 3: [finding id, input, expected `clean()` output]. Each input must be flagged raw and clean after. */
const FIX3_LEAKS: [string, string, string][] = [
  ['R3-underscore', 'token=_abc123_', 'token=<redacted>'],
  ['R3-b', 'tbfzcatEkSponJkY+qgpwKlSpQvHYdMTBrHCknPn', '<redacted>'],
  ['R3-emphasis', 'Password: **S3cr3t!**', 'Password: **<redacted>**'],
  ['R3-c', 'AWUIL19JPgpCug/l5LODDS0XMNJyr3ZA/fh0nvp3', '<redacted>'],
];

/** Fix round 3: real three.js and project paths that rule (c) must leave alone. */
const FIX3_GARBLE: [string, string][] = [
  ['R3-c', 'import { CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js"'],
  ['R3-c', 'three/examples/jsm/renderers/CSS2DRenderer.js'],
  ['R3-c', 'src/textures/Rock4K/Rock4KNormal/RockAlbedo.png'],
  ['R3-c', 'assets/textures/Grass02Diffuse/PineBark2K/Color'],
  ['R3-c', 'examples/jsm/renderers/CSS3DRenderer/CSS2DRenderer'],
  ['R3-c', 'src/world/macOSAppWindow/iOSViewport/terrainMesh'],
  ['R3-emphasis', 'Secret: *the* lake'],
];

describe('fix round 3', () => {
  it.each(FIX3_LEAKS)('%s cleans %s', (_id, input, expected) => {
    expect(clean(input)).toBe(expected);
  });

  it.each(FIX3_LEAKS)('%s flags %s raw and passes after', (_id, input) => {
    expect(findLeaks(input)).not.toEqual([]);
    expect(findLeaks(clean(input))).toEqual([]);
  });

  it.each(FIX3_GARBLE)('%s leaves %s unchanged', (_id, input) => {
    expect(clean(input)).toBe(input);
    expect(findLeaks(input)).toEqual([]);
  });
});
