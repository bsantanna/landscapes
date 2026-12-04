// The words search engines show for every page type, derived from the catalog so that a new
// scene or model needs no hand-written copy. They lead with what people comparing local LLMs
// type: the model name, "local LLM", "3D coding" and "three.js".
import type { ModelSummary } from '../content/catalog';
import type { CatalogScene, CatalogWorld } from '../content/types';
import { formatDuration, formatTokens, totalTokens } from '../shared/format';

export interface PageText {
  title: string;
  description: string;
}

const names = (models: { name: string }[]): string => [...new Set(models.map((m) => m.name))].join(', ');
const fixes = (n: number): string => (n === 1 ? '1 human fix' : `${n} human fixes`);
const llms = (n: number): string => (n === 1 ? '1 local LLM' : `${n} local LLMs`);

export function homeText(scenes: CatalogScene[]): PageText {
  const models = scenes.flatMap((s) => s.worlds.map((w) => w.model));
  const count = new Set(models.map((m) => m.slug)).size;
  return {
    title: 'Local LLMs compared on 3D coding (three.js)',
    description:
      `${llms(count)} (${names(models)}) each code the same three.js 3D world from one prompt. ` +
      'Compare the time, tokens and human fixes, watch the result, then enter the live world.',
  };
}

export function sceneText(scene: CatalogScene): PageText {
  return {
    title: `${scene.title}: ${llms(scene.worlds.length)} code it in three.js`,
    description:
      `${scene.description} ${names(scene.worlds.map((w) => w.model))} each coded it from the same prompt: ` +
      'compare time, tokens and human fixes, then enter the live 3D world.',
  };
}

export function worldText(world: CatalogWorld, scene: CatalogScene): PageText {
  const f = world.figures;
  return {
    title: `${world.model.name} codes ${scene.title} in three.js · local LLM test`,
    description:
      `${world.title}: a three.js 3D world coded by ${world.model.name} running locally, in ` +
      `${formatDuration(f.wallMs)} with ${formatTokens(totalTokens(f))} tokens and ${fixes(world.adjustments.length)}. ` +
      'Watch it, read the report, then enter the world.',
  };
}

export function modelsText(summaries: ModelSummary[]): PageText {
  return {
    title: 'Local LLM leaderboard for 3D coding (three.js)',
    description:
      `${llms(summaries.length)} compared on coding three.js worlds from the same prompts: ` +
      `median time, tokens and output speed for ${names(summaries.map((s) => s.model))}.`,
  };
}

export function modelText(summary: ModelSummary): PageText {
  const { model, worlds } = summary;
  const count = worlds.length === 1 ? '1 three.js world' : `${worlds.length} three.js worlds`;
  return {
    title: `${model.name} for 3D coding: local LLM three.js results`,
    description:
      `How ${model.name} by ${model.maker} does as a local LLM coding 3D: ${count}, median ` +
      `${formatDuration(summary.medianWallMs)}, ${formatTokens(summary.medianTokens)} tokens, ` +
      `${Math.round(summary.medianTps)} tok/s output, ${fixes(summary.adjustments)}.`,
  };
}
