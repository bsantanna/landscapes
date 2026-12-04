// Pseudonymises recorded fixture text so committed fixtures hold no real private data,
// while keeping realistic strings (paths stay paths, hosts stay hosts) for the cleaning tests.
import { userInfo } from 'node:os';
import { isTemplate, PROMPT_BLOCK } from './extract.ts';

const ALIAS = 'alice';
const REDACTED = '<fixture-redacted>';
const HOME_PATH = /\/(Users|home)\/([^/\s"'`\\:]+)/g;
const BASE64_RUN = /(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{40,}={0,2}/g;
const SKILL_MARKER = '[IMPORTANT: User invoked the';

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A long base64 run mixing digits and both cases; paths (leading `/`) and hex hashes are left alone. */
const looksLikeBase64Secret = (run: string) =>
  !run.startsWith('/') && /\d/.test(run) && /[A-Z]/.test(run) && /[a-z]/.test(run);

export function pseudonymise(text: string): string {
  const names = new Set([userInfo().username]);
  for (const [, , name] of text.matchAll(HOME_PATH)) names.add(name);
  names.delete(ALIAS);

  let out = text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, REDACTED)
    .replace(/\b(?:sk|pk-lf)-[A-Za-z0-9_-]{8,}/g, REDACTED)
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/g, REDACTED)
    .replace(BASE64_RUN, (run) => (looksLikeBase64Secret(run) ? REDACTED : run))
    .replace(/btech\.software/gi, 'corp.example')
    .replace(HOME_PATH, `/$1/${ALIAS}`);
  for (const name of names) out = out.replace(new RegExp(`\\b${escapeRegExp(name)}\\b`, 'g'), ALIAS);
  return out;
}

/**
 * Keeps only the skill header line (`[IMPORTANT: User invoked the "<skill>" skill…]`) and the
 * user's prompt block (`WORLD:` … `DIALS:`), taken from the skill message or a later user message.
 * Throws, naming the session, when either is missing.
 */
export function skillPromptOnly(sessionId: string, firstUserTexts: string[]): string[] {
  const skillIndex = firstUserTexts.findIndex((text) => text.includes(SKILL_MARKER));
  const blocks =
    skillIndex === -1
      ? []
      : firstUserTexts
          .slice(skillIndex)
          .flatMap((text) => [...text.matchAll(PROMPT_BLOCK)].map(([block]) => block))
          .filter((block) => !isTemplate(block));
  const prompt = blocks.at(-1);
  if (prompt === undefined) {
    throw new Error(`${sessionId}: no skill prompt with a filled-in WORLD:…DIALS: block in the first user messages`);
  }
  const skill = firstUserTexts[skillIndex];
  const start = skill.indexOf(SKILL_MARKER);
  const lineEnd = skill.indexOf('\n', start);
  return [`${skill.slice(start, lineEnd === -1 ? undefined : lineEnd)}\n\n${prompt}`];
}
