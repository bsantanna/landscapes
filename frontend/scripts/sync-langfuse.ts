// content:sync — reads sessions from Langfuse and writes content/worlds/<sessionId>.json.
// Usage: npm run content:sync -- [--force] [sessionId…]   (no IDs: re-sync every existing world)
// Never deletes or shrinks a stored world: a session cleaned out of Langfuse keeps its stored record
// (--force overwrites a record when Langfuse now has fewer calls than were stored).
// Needs LANGFUSE_API_KEY (e.g. `set -a; . ~/.omp/agent/.env; set +a`).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ModelInfo, SceneInfo, WorldRecord } from '../src/app/content/types.ts';
import { fetchSessionObservations } from './lib/langfuse.ts';
import { withOmpTurns } from './lib/omp.ts';
import { reduceSessionStream } from './lib/reduce.ts';
import { resyncSession } from './lib/sync.ts';

const CONTENT = join(import.meta.dirname, '..', 'content');
const WORLDS = join(CONTENT, 'worlds');
const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

if (!process.env['LANGFUSE_API_KEY']) {
  console.error('LANGFUSE_API_KEY is not set. Run: set -a; . ~/.omp/agent/.env; set +a');
  process.exit(1);
}

const force = process.argv.includes('--force');
// --omp <file>: the run's omp session log, for the turns Langfuse never recorded (one session only).
const ompAt = process.argv.indexOf('--omp');
const ompFile = ompAt === -1 ? null : process.argv[ompAt + 1];
const args = process.argv
  .map((a, i) => (ompAt !== -1 && (i === ompAt || i === ompAt + 1) ? '--force' : a)) // drop --omp and its file
  .slice(2)
  .filter((a) => a !== '--force');
if (ompFile !== null && (!ompFile || args.length !== 1)) {
  console.error('usage: npm run content:sync -- <sessionId> --omp <omp session .jsonl>');
  process.exit(1);
}
const ids = args.length > 0 ? args : readdirSync(WORLDS).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
if (ids.length === 0) {
  console.error('usage: npm run content:sync -- <sessionId…>');
  process.exit(1);
}

const deps = {
  load: async (id: string) => {
    const session = await reduceSessionStream(id, fetchSessionObservations(id));
    return ompFile ? withOmpTurns(session, readFileSync(ompFile, 'utf8')) : session;
  },
  scenes: readJson<SceneInfo[]>(join(CONTENT, 'scenes.json')),
  models: readJson<ModelInfo[]>(join(CONTENT, 'models.json')),
};

let failed = 0;
for (const id of ids) {
  try {
    const file = join(WORLDS, `${id}.json`);
    const stored = existsSync(file) ? readJson<WorldRecord>(file) : null;
    const outcome = await resyncSession(id, deps, stored, { force });
    if (outcome.action === 'keep') {
      console.log(`${id}: ${outcome.reason}`);
      continue;
    }
    const { record } = outcome;
    writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
    console.log(`${id}: ${record.modelId}, ${record.figures.turns} turns, ${record.adjustments.length} adjustment(s)`);
  } catch (error) {
    failed++;
    console.error(String(error instanceof Error ? error.message : error));
  }
}
process.exit(failed ? 1 : 0);
