// Joins curated scenes/models, synced world records and the media on disk into the site catalog.
import { Marked } from 'marked';
import type { Catalog, CatalogScene, CatalogWorld, ModelInfo, SceneInfo, WorldRecord } from '../../src/app/content/types.ts';

export interface WorldMedia {
  title: string;
  cameras: string[];
  hasVideo: boolean;
  hasPoster: boolean;
  hasWorld: boolean;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SAFE_HREF = /^(?:https?:|mailto:|#|\/(?![\/\\]))/i;

const markdown = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML in a report is shown as text, never rendered (placeholders like <local server> stay visible).
    html({ text, block }) {
      return block ? `<p>${escapeHtml(text.trim())}</p>\n` : escapeHtml(text);
    },
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      return SAFE_HREF.test(href) ? `<a href="${escapeHtml(href)}" rel="noopener" target="_blank">${label}</a>` : label;
    },
    image({ text }) {
      return escapeHtml(text);
    },
  },
});

export const renderMarkdown = (text: string): string => markdown.parse(text, { async: false }) as string;

export function buildCatalog(input: {
  scenes: SceneInfo[];
  models: ModelInfo[];
  records: WorldRecord[];
  media: Map<string, WorldMedia | null>;
}): { catalog: Catalog; warnings: string[] } {
  const warnings: string[] = [];
  const modelById = new Map(input.models.map((m) => [m.id, m]));
  const sceneByFingerprint = new Map(input.scenes.map((s) => [s.fingerprint, s]));

  // One world per model per scene: the latest run wins.
  const latest = new Map<string, WorldRecord>();
  for (const record of input.records) {
    if (!modelById.has(record.modelId)) {
      throw new Error(`${record.sessionId}: unknown model ${record.modelId}. Add it to content/models.json.`);
    }
    if (!sceneByFingerprint.has(record.fingerprint)) {
      throw new Error(`${record.sessionId}: unknown scene fingerprint ${record.fingerprint}. Add it to content/scenes.json.`);
    }
    const media = input.media.get(record.sessionId);
    if (!media) continue;
    const missing = [
      media.hasWorld ? null : 'world/index.html',
      media.hasVideo ? null : 'video.mp4',
      media.hasPoster ? null : 'poster.webp',
    ].filter(Boolean);
    if (missing.length) {
      throw new Error(`${record.sessionId}: missing ${missing.join(', ')} in public/worlds/${record.sessionId}/`);
    }
    const key = `${record.fingerprint}|${record.modelId}`;
    const other = latest.get(key);
    if (!other) {
      latest.set(key, record);
      continue;
    }
    const [keep, drop] = record.startedAt > other.startedAt ? [record, other] : [other, record];
    latest.set(key, keep);
    warnings.push(`${drop.sessionId} dropped: ${keep.sessionId} is a later ${keep.modelId} run of the same scene`);
  }

  const scenes: CatalogScene[] = [];
  for (const scene of input.scenes) {
    const records = [...latest.values()]
      .filter((r) => r.fingerprint === scene.fingerprint)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    if (records.length === 0) continue;
    const worlds = records.map((record, index): CatalogWorld => {
      const media = input.media.get(record.sessionId)!;
      const base = `/worlds/${record.sessionId}`;
      const { reportMarkdown, adjustments, timeline: _timeline, ...rest } = record;
      return {
        ...rest,
        title: media.title,
        model: modelById.get(record.modelId)!,
        sceneSlug: scene.slug,
        reportHtml: renderMarkdown(reportMarkdown),
        adjustments: adjustments.map(({ reportMarkdown: md, ...a }) => ({ ...a, reportHtml: renderMarkdown(md) })),
        media: {
          world: `${base}/world/index.html`,
          video: `${base}/video.mp4`,
          poster: `${base}/poster.webp`,
          timeline: `/timelines/${record.sessionId}.json`,
          stills: Object.fromEntries(media.cameras.map((c) => [c, `${base}/stills/${c}.webp`])),
        },
        isNew: index === 0,
      };
    });
    const unknown = (scene.order ?? []).filter((slug) => !worlds.some((w) => w.model.slug === slug));
    if (unknown.length) {
      throw new Error(`${scene.slug}: order names no world of this scene: ${unknown.join(', ')}. Fix it in content/scenes.json.`);
    }
    const first = records[0];
    scenes.push({
      ...scene,
      worlds,
      updatedAt: first.startedAt,
      skill: first.skill,
      prompt: first.prompt,
      dials: first.dials,
    });
  }
  scenes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { catalog: { scenes }, warnings };
}
