// Content shapes shared by the content scripts and the app.

export interface ModelInfo {
  id: string;
  slug: string;
  name: string;
  family: string;
  color: string;
  /** Maker's logo, site-absolute SVG path. */
  logo: string;
  /** Who makes the model, for the logo's label. */
  maker: string;
  /** The maker's official website. */
  makerUrl: string;
  /** The machines it ran on in the lab, e.g. "2× NVIDIA DGX Spark". */
  hardware: string;
  /** The Mia AI Lab serving recipe this model ran with. */
  recipe: string;
  /** The maker's model card on Hugging Face. */
  huggingface: string;
  /** Sessions whose calls Langfuse recorded without a model name: they ran on this model. */
  sessions?: string[];
}

export interface SceneInfo {
  fingerprint: string;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  cover: string /* sessionId */;
  /** The world skill this scene's prompt is given to, e.g. "world-taste". Set together with `prompt`. */
  skill?: string;
  /** The scene's WORLD block, as given to every model; its fingerprint is `fingerprint`. */
  prompt?: string;
  /** Sessions whose start has no WORLD block (e.g. a one-line brief): their prompt is taken from this scene. */
  sessions?: string[];
  /** Curated card order, as model slugs: the scene page's default "Featured" sort. */
  order?: string[];
}

export interface Figures {
  wallMs: number;
  turns: number;
  input: number;
  cached: number;
  output: number;
  reasoning: number;
  generationMs: number;
  outputTps: number;
  ttftMedianMs: number | null;
  tools: Record<string, number>;
}

export interface AdjustmentRecord {
  at: string;
  message: string;
  reportMarkdown: string;
  figures: Figures;
}

/** One model call on the session clock, for the timeline. */
export interface TimelineCall {
  /** Start, in ms after the session's first call. */
  t: number;
  /** Duration, in ms. */
  d: number;
  /** Time to first token, in ms, when known. */
  ttft: number | null;
  /** 0 for the initial build, k for adjustment k. */
  phase: number;
  input: number;
  cached: number;
  output: number;
  /** Tools the call asked for; none for a text reply. */
  tools: string[];
}

/** content/worlds/<sessionId>.json */
export interface WorldRecord {
  sessionId: string;
  fingerprint: string;
  skill: string;
  prompt: string;
  dials: string | null;
  modelId: string;
  thinking: string | null;
  startedAt: string;
  summaryAt: string;
  reportMarkdown: string;
  figures: Figures;
  adjustments: AdjustmentRecord[];
  /** Every model call of the session (side calls excluded), in start order. */
  timeline: TimelineCall[];
}

export interface CatalogWorld extends Omit<WorldRecord, 'reportMarkdown' | 'adjustments' | 'timeline'> {
  title: string;
  model: ModelInfo;
  sceneSlug: string;
  reportHtml: string;
  adjustments: (Omit<AdjustmentRecord, 'reportMarkdown'> & { reportHtml: string })[];
  /** Site-absolute URLs; `timeline` is a JSON TimelineCall[], loaded on demand. */
  media: { world: string; video: string; poster: string; timeline: string; stills: Record<string, string> };
  /** The latest startedAt in its scene. */
  isNew: boolean;
}

export interface CatalogScene extends SceneInfo {
  worlds: CatalogWorld[];
  updatedAt: string;
  skill: string;
  prompt: string;
  dials: string | null;
}

/** generated/catalog.json; scenes newest updatedAt first. */
export interface Catalog {
  scenes: CatalogScene[];
}
