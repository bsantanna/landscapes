// Turns one Langfuse session into the WorldRecord the site publishes: extract, clean, check.
import type { ModelInfo, SceneInfo, WorldRecord } from '../../src/app/content/types.ts';
import { clean as defaultClean, findLeaks, type CleanOptions } from './clean.ts';
import { extractWorld } from './extract.ts';
import type { ReducedSession } from './reduce.ts';

export interface SyncDeps {
  load(id: string): Promise<ReducedSession>;
  scenes: SceneInfo[];
  models: ModelInfo[];
  clean?: (text: string, opts?: CleanOptions) => string;
  cleanOptions?: CleanOptions;
}

export async function syncSession(sessionId: string, deps: SyncDeps): Promise<WorldRecord> {
  const session = await deps.load(sessionId);
  const raw = extractWorld(session);

  if (!deps.scenes.some((scene) => scene.fingerprint === raw.fingerprint)) {
    throw new Error(
      `${sessionId}: unknown scene fingerprint ${raw.fingerprint}. ` +
        `Add a scene for this prompt to content/scenes.json. Prompt starts: ${raw.prompt.slice(0, 200)}`,
    );
  }
  if (!deps.models.some((model) => model.id === raw.modelId)) {
    throw new Error(`${sessionId}: unknown model ${raw.modelId}. Add it to content/models.json.`);
  }

  const scrub = deps.clean ?? defaultClean;
  const opts = deps.cleanOptions;
  const tidy = (text: string) => scrub(text, opts);
  const record: WorldRecord = {
    ...raw,
    prompt: tidy(raw.prompt),
    reportMarkdown: tidy(raw.reportMarkdown),
    adjustments: raw.adjustments.map((adjustment) => ({
      ...adjustment,
      message: tidy(adjustment.message),
      reportMarkdown: tidy(adjustment.reportMarkdown),
    })),
  };

  const texts: [string, string][] = [
    ['prompt', record.prompt],
    ['reportMarkdown', record.reportMarkdown],
    ...record.adjustments.flatMap((a, i): [string, string][] => [
      [`adjustments[${i}].message`, a.message],
      [`adjustments[${i}].reportMarkdown`, a.reportMarkdown],
    ]),
  ];
  const leaks = texts.flatMap(([field, text]) => findLeaks(text, opts).map((leak) => `${field}: ${leak}`));
  if (leaks.length > 0) throw new Error(`${sessionId}: private data survived cleaning:\n  ${leaks.join('\n  ')}`);
  return record;
}
