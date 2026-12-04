// Records reduced Langfuse sessions as test fixtures in scripts/fixtures/<sessionId>.json.
// Usage: node scripts/record-fixtures.ts <sessionId…>  (needs LANGFUSE_API_KEY in the environment)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isSubstantial } from './lib/extract.ts';
import { fetchSessionObservations } from './lib/langfuse.ts';
import { pseudonymise, skillPromptOnly } from './lib/pseudonymise.ts';
import { reduceSessionStream } from './lib/reduce.ts';

const FIXTURES = join(import.meta.dirname, 'fixtures');
const TRIMMED_LENGTH = 200;

// Fixtures are committed and the repo ships a public image: every string is pseudonymised.
const pseudonymiseAll = (value: unknown): unknown =>
  typeof value === 'string'
    ? pseudonymise(value)
    : Array.isArray(value)
      ? value.map(pseudonymiseAll)
      : value !== null && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, pseudonymiseAll(item)]))
        : value;

const sessionIds = process.argv.slice(2);
if (sessionIds.length === 0) {
  console.error('usage: node scripts/record-fixtures.ts <sessionId…>');
  process.exit(1);
}

for (const sessionId of sessionIds) {
  const session = await reduceSessionStream(sessionId, fetchSessionObservations(sessionId));
  for (const generation of session.generations) {
    if (!isSubstantial(generation.output.text)) {
      generation.output.text = generation.output.text.slice(0, TRIMMED_LENGTH);
    }
  }
  session.firstUserTexts = skillPromptOnly(sessionId, session.firstUserTexts);
  const file = join(FIXTURES, `${sessionId}.json`);
  writeFileSync(file, JSON.stringify(pseudonymiseAll(session), null, 2) + '\n');
  console.log(`${file}: ${session.generations.length} generations`);
}
