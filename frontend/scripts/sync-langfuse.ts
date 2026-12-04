// content:sync — reads sessions from Langfuse and writes content/worlds/<sessionId>.json.
// Usage: npm run content:sync -- [sessionId…]   (no IDs: re-sync every existing world)
// Needs LANGFUSE_API_KEY (e.g. `set -a; . ~/.omp/agent/.env; set +a`).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ModelInfo, SceneInfo } from '../src/app/content/types.ts';
import { fetchSessionObservations } from './lib/langfuse.ts';
import { reduceSessionStream } from './lib/reduce.ts';
import { syncSession } from './lib/sync.ts';

const CONTENT = join(import.meta.dirname, '..', 'content');
const WORLDS = join(CONTENT, 'worlds');
const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

if (!process.env['LANGFUSE_API_KEY']) {
  console.error('LANGFUSE_API_KEY is not set. Run: set -a; . ~/.omp/agent/.env; set +a');
  process.exit(1);
}

const args = process.argv.slice(2);
const ids = args.length > 0 ? args : readdirSync(WORLDS).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
if (ids.length === 0) {
  console.error('usage: npm run content:sync -- <sessionId…>');
  process.exit(1);
}

const deps = {
  load: (id: string) => reduceSessionStream(id, fetchSessionObservations(id)),
  scenes: readJson<SceneInfo[]>(join(CONTENT, 'scenes.json')),
  models: readJson<ModelInfo[]>(join(CONTENT, 'models.json')),
};

let failed = 0;
for (const id of ids) {
  try {
    const record = await syncSession(id, deps);
    writeFileSync(join(WORLDS, `${id}.json`), JSON.stringify(record, null, 2) + '\n');
    console.log(`${id}: ${record.modelId}, ${record.figures.turns} turns, ${record.adjustments.length} adjustment(s)`);
  } catch (error) {
    failed++;
    console.error(String(error instanceof Error ? error.message : error));
  }
}
process.exit(failed ? 1 : 0);
