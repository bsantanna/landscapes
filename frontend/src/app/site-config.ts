// Shared with the Node build scripts (scripts/*.ts): keep this file free of imports.

/** Public origin of the website, used for absolute Open Graph URLs. */
export const SITE_ORIGIN = 'https://landscapes.btech.software';

/** The agent harness every run uses. */
export const HARNESS = 'omp';

/** Acknowledgements on the About page. */
export const RECIPES_URL = 'https://github.com/MiaAI-Lab';
export const TENSORFOLD_URL = 'https://github.com/ashhart/TensorFold';
export const AGENT_LAB_URL = 'https://github.com/btech-software/agent-lab';
export const HARNESS_URL = 'https://omp.sh';
export const WORLD_TASTE_URL = 'https://github.com/StarKnightt/world-taste';

/** The author, on the About page. */
export const AUTHOR = {
  name: "Bruno Sant'Anna",
  github: 'https://github.com/bsantanna',
  x: 'https://x.com/brnsantanna',
  avatar: '/about/bruno.webp',
  /** The X profile banner (1500×500), shown large when the avatar is clicked. */
  banner: '/about/bruno-banner.webp',
};

/** Microsoft Clarity project (shared with agent-lab for now), loaded only after the visitor accepts analytics. */
export const CLARITY_PROJECT_ID = 'yz1w4p0fix';
export const REPO_URL = 'https://github.com/bsantanna/landscapes';
/** Where visitors reach the publisher, for questions about the site, the terms or their privacy. */
export const ISSUES_URL = `${REPO_URL}/issues`;
export const COMPANY_URL = 'https://github.com/btech-software';
