// content:build — joins content/ and public/worlds/ into generated/catalog.json.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ModelInfo, SceneInfo, WorldRecord } from '../src/app/content/types.ts';
import { buildCatalog, type WorldMedia } from './lib/catalog.ts';

const ROOT = join(import.meta.dirname, '..');
const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;
const worldsDir = join(ROOT, 'content', 'worlds');
const records = readdirSync(worldsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => readJson<WorldRecord>(join(worldsDir, f)));

const media = new Map<string, WorldMedia | null>();
for (const record of records) {
  const dir = join(ROOT, 'public', 'worlds', record.sessionId);
  if (!existsSync(join(dir, 'world.json'))) {
    console.warn(`${record.sessionId}: not listed — no public/worlds/${record.sessionId}/world.json (run add-world)`);
    media.set(record.sessionId, null);
    continue;
  }
  const meta = readJson<{ title: string; cameras: string[] }>(join(dir, 'world.json'));
  for (const camera of meta.cameras) {
    if (!existsSync(join(dir, 'stills', `${camera}.webp`))) {
      throw new Error(`${record.sessionId}: missing stills/${camera}.webp`);
    }
  }
  media.set(record.sessionId, {
    ...meta,
    hasVideo: existsSync(join(dir, 'video.mp4')),
    hasPoster: existsSync(join(dir, 'poster.webp')),
    hasWorld: existsSync(join(dir, 'world', 'index.html')),
  });
}

try {
  const { catalog, warnings } = buildCatalog({
    scenes: readJson<SceneInfo[]>(join(ROOT, 'content', 'scenes.json')),
    models: readJson<ModelInfo[]>(join(ROOT, 'content', 'models.json')),
    records,
    media,
  });
  warnings.forEach((w) => console.warn(`warning: ${w}`));
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  writeFileSync(join(ROOT, 'generated', 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  // Timelines stay out of the page bundle: one file per listed world, served as /timelines/<id>.json.
  const timelines = join(ROOT, 'generated', 'timelines');
  rmSync(timelines, { recursive: true, force: true });
  mkdirSync(timelines, { recursive: true });
  const listed = new Set(catalog.scenes.flatMap((s) => s.worlds.map((w) => w.sessionId)));
  for (const record of records.filter((r) => listed.has(r.sessionId))) {
    writeFileSync(join(timelines, `${record.sessionId}.json`), JSON.stringify(record.timeline ?? []));
  }
  const worlds = catalog.scenes.reduce((n, s) => n + s.worlds.length, 0);
  console.log(`generated/catalog.json: ${catalog.scenes.length} scene(s), ${worlds} world(s)`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
