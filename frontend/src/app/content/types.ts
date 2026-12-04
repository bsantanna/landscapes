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
  /** The machines it ran on in the lab, e.g. "2× NVIDIA DGX Spark". */
  hardware: string;
  /** The maker's model card on Hugging Face. */
  huggingface: string;
}

export interface SceneInfo {
  fingerprint: string;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  cover: string /* sessionId */;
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
}

export interface CatalogWorld extends Omit<WorldRecord, 'reportMarkdown' | 'adjustments'> {
  title: string;
  model: ModelInfo;
  sceneSlug: string;
  reportHtml: string;
  adjustments: (Omit<AdjustmentRecord, 'reportMarkdown'> & { reportHtml: string })[];
  /** Site-absolute URLs. */
  media: { world: string; video: string; poster: string; stills: Record<string, string> };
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
