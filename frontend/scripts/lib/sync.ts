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
  const extracted = extractWorld(session, deps.scenes);
  const listedModel = deps.models.find((model) => model.sessions?.includes(sessionId));
  const raw = { ...extracted, modelId: extracted.modelId || (listedModel?.id ?? '') };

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

/** What content:sync does with one session: write a fresh record, or keep the stored one. */
export type SyncOutcome = { action: 'write'; record: WorldRecord } | { action: 'keep'; reason: string };

/**
 * Re-syncs a session without ever losing a stored world. Langfuse is cleaned from time to time,
 * so a session may be gone (keep the stored record) or partly gone (fewer calls than stored: keep
 * it too, unless `force`). Only a session that is neither in Langfuse nor stored is an error.
 */
export async function resyncSession(
  sessionId: string,
  deps: SyncDeps,
  stored: WorldRecord | null,
  options: { force?: boolean } = {},
): Promise<SyncOutcome> {
  const session = await deps.load(sessionId);
  if (session.generations.length === 0) {
    if (stored) return { action: 'keep', reason: 'no longer in Langfuse; kept the stored record' };
    throw new Error(`${sessionId}: not found in Langfuse, and no stored record`);
  }
  const record = await syncSession(sessionId, { ...deps, load: async () => session });
  const before = stored?.timeline?.length ?? 0;
  if (stored && !options.force && record.timeline.length < before) {
    return {
      action: 'keep',
      reason: `Langfuse has fewer calls than stored (${record.timeline.length} < ${before}), probably partly cleaned; kept the stored record (use --force to overwrite)`,
    };
  }
  return { action: 'write', record };
}
