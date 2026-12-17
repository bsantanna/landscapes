// The words search engines show for every page type, derived from the catalog so that a new
// scene or model needs no hand-written copy. They lead with what people comparing local LLMs
// type: "local LLM", "3D coding", "three.js" and, on a world page, the model name. Home and
// scene pages say local LLMs are tested without naming or counting them, so the copy holds
// as models are added.
import type { CatalogScene, CatalogWorld } from '../content/types';
import { formatDuration, formatTokens, totalTokens } from '../shared/format';

export interface PageText {
  title: string;
  description: string;
}

const fixes = (n: number): string => (n === 1 ? '1 human fix' : `${n} human fixes`);

export function homeText(): PageText {
  return {
    title: 'Local LLMs compared on 3D coding (three.js)',
    description:
      'Each local LLM codes the same three.js 3D world from one prompt. ' +
      'Compare the time, tokens and human fixes, watch the result, then enter the live world.',
  };
}

export function sceneText(scene: CatalogScene): PageText {
  return {
    title: `${scene.title}: local LLMs code it in three.js`,
    description:
      `${scene.description} Each local LLM coded it from the same prompt: ` +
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
