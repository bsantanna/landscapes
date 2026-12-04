import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ModelInfo, SceneInfo } from '../../src/app/content/types.ts';
import { clean } from './clean.ts';
import type { ReducedSession } from './reduce.ts';
import { syncSession } from './sync.ts';

const root = join(import.meta.dirname, '..', '..');
const scenes: SceneInfo[] = JSON.parse(readFileSync(join(root, 'content/scenes.json'), 'utf8'));
const models: ModelInfo[] = JSON.parse(readFileSync(join(root, 'content/models.json'), 'utf8'));
const load = async (id: string): Promise<ReducedSession> =>
  JSON.parse(readFileSync(join(import.meta.dirname, '..', 'fixtures', `${id}.json`), 'utf8'));
const cleanOptions = { extraInternalHosts: [/\b(?:[\w-]+\.)*corp\.example\b/gi] };
const deps = { load, scenes, models, cleanOptions };
const IDS = [
  '01a237fb-7cca-7147-9ccd-d8d03157eb51',
  '01a23bab-f8c7-72ec-9433-67627e7c8f6d',
  '01a23d20-0006-754d-9e83-4b5bbaaec046',
  '01a23d72-e18b-7742-a310-d59ae8003dc2',
];

describe('syncSession', () => {
  it.each(IDS)('cleans every published text of %s', async (id) => {
    const record = await syncSession(id, deps);
    const tidy = (t: string) => clean(t, cleanOptions);
    expect(record.prompt).toBe(tidy(record.prompt));
    expect(record.reportMarkdown).toBe(tidy(record.reportMarkdown));
    expect(record.reportMarkdown.length).toBeGreaterThan(200);
    for (const a of record.adjustments) {
      expect(a.message).toBe(tidy(a.message));
      expect(a.reportMarkdown).toBe(tidy(a.reportMarkdown));
    }
    expect(JSON.stringify(record)).not.toMatch(/corp\.example|\/Users\/|localhost/);
  });

  it('runs every text through the clean function', async () => {
    const seen: string[] = [];
    const record = await syncSession(IDS[3], { ...deps, clean: (t) => (seen.push(t), `C:${t.length}`) });
    expect(record.prompt).toMatch(/^C:/);
    expect(record.reportMarkdown).toMatch(/^C:/);
    expect(record.adjustments.length).toBe(1);
    expect(record.adjustments[0].message).toMatch(/^C:/);
    expect(record.adjustments[0].reportMarkdown).toMatch(/^C:/);
    expect(seen.length).toBe(4);
  });

  it('fails on an unknown scene, naming the session, the prompt and scenes.json', async () => {
    const error = await syncSession(IDS[0], { ...deps, scenes: [] }).catch((e: Error) => e);
    expect(String(error)).toContain(IDS[0]);
    expect(String(error)).toContain('content/scenes.json');
    expect(String(error)).toContain('WORLD:');
  });

  it('fails on an unknown model, naming it and models.json', async () => {
    const error = await syncSession(IDS[0], { ...deps, models: [] }).catch((e: Error) => e);
    expect(String(error)).toContain('Inkling-2-Small-DERISKED');
    expect(String(error)).toContain('content/models.json');
  });

  it('fails when a leak survives cleaning, listing it', async () => {
    const leaky = (t: string) => `${t} see /Users/bob/secret.txt`;
    const error = await syncSession(IDS[0], { ...deps, clean: leaky }).catch((e: Error) => e);
    expect(String(error)).toMatch(/private data survived/);
    expect(String(error)).toContain('/Users/bob');
  });
});
