// add-world — copies a finished run into public/worlds/<sessionId>/.
// Usage: npm run add-world -- --dir <run dir> --session <sessionId> [--title "<title>"] [--stills <dir>] [--record] [--capture] [--headed]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { encodeVideo, toWebp } from './lib/media.ts';
import { captureStills } from './capture-stills.ts';
import { recordVideo } from './record-video.ts';

const { values } = parseArgs({
  options: {
    dir: { type: 'string' },
    session: { type: 'string' },
    title: { type: 'string' },
    stills: { type: 'string' },
    headed: { type: 'boolean', default: false },
    record: { type: 'boolean', default: false },
    capture: { type: 'boolean', default: false },
  },
});
if (!values.dir || !values.session) {
  console.error('usage: npm run add-world -- --dir <run dir> --session <sessionId> [--title "<title>"] [--stills <dir>]');
  process.exit(1);
}
const dir = values.dir;
const out = join(import.meta.dirname, '..', 'public', 'worlds', values.session);

// Title: --title, else the README's first "# " heading, else its first **bold** run.
function findTitle(): string {
  if (values.title) return values.title;
  const readme = join(dir, 'README.md');
  const text = existsSync(readme) ? readFileSync(readme, 'utf8') : '';
  const title = /^# (.+)$/m.exec(text)?.[1] ?? /\*\*([^*]+)\*\*/.exec(text)?.[1];
  if (!title) throw new Error(`${dir}: no title — pass --title`);
  return title.trim();
}

// Stills: <dir>/stills/*.png (or --stills <dir>), camera name = file name without an "s-" prefix.
// Order: capture.json's order when present, hero first.
function findStills(): Map<string, string> {
  const stillsDir = values.stills ?? join(dir, 'stills');
  const stills = new Map<string, string>();
  if (existsSync(stillsDir)) {
    const images = readdirSync(stillsDir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort();
    // A folder that mixes stills with scratch images marks the stills with an "s-" prefix.
    const prefixed = images.filter((f) => f.startsWith('s-'));
    for (const file of prefixed.length ? prefixed : images) {
      stills.set(basename(file).replace(/\.\w+$/, '').replace(/^s-/, ''), join(stillsDir, file));
    }
  }
  if (!stills.has('hero')) {
    const hero = [join(dir, 'hero.png'), join(dir, 'assets', 'hero.png')].find(existsSync);
    if (hero) stills.set('hero', hero);
  }
  if (!stills.has('hero')) throw new Error(`${dir}: no hero still (stills/hero.png, hero.png or assets/hero.png)`);
  const capture = join(stillsDir, 'capture.json');
  const order: string[] = existsSync(capture)
    ? (JSON.parse(readFileSync(capture, 'utf8')).stills ?? []).map((s: { camera: string }) => s.camera)
    : [];
  const rank = (c: string) => (c === 'hero' ? -1 : order.includes(c) ? order.indexOf(c) : order.length);
  return new Map([...stills].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)));
}

function findVideo(root: string, depth = 0): string | null {
  if (depth > 4) return null;
  for (const entry of readdirSync(root).sort()) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.world-check' || entry.startsWith('.')) continue;
    const path = join(root, entry);
    if (statSync(path).isDirectory()) {
      const found = findVideo(path, depth + 1);
      if (found) return found;
    } else if (/\.(mp4|webm)$/i.test(entry)) return path;
  }
  return null;
}

const worldHtml = join(dir, 'dist', 'index.html');
if (!existsSync(worldHtml)) throw new Error(`${dir}: no dist/index.html — build the run first`);
// Minified three.js trips the prose rules (`this.local`, version numbers); worlds get a narrow scan.
const WORLD_LEAKS = /\/Users\/[^\s/"'`]+|\/home\/[a-z][\w.-]*\/|[A-Za-z]:\\Users\\|\b(?:[\w-]+\.)*btech\.software\b/gi;
const leaks = [...new Set(readFileSync(worldHtml, 'utf8').match(WORLD_LEAKS) ?? [])];
if (leaks.length) throw new Error(`${worldHtml}: private data in the world:\n  ${leaks.slice(0, 10).join('\n  ')}`);
const title = findTitle();
// Build next to the target and swap at the end, so a failed re-intake never unpublishes a world.
const final = out;
const work = `${final}.partial`;
rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, 'world'), { recursive: true });
mkdirSync(join(work, 'stills'), { recursive: true });
copyFileSync(worldHtml, join(work, 'world', 'index.html'));
// --capture: stills come from the live world itself (for runs whose stills/ hold references, not captures).
const stills = values.capture ? await captureStills(join(work, 'world'), join(work, '.captures'), values.headed) : findStills();
for (const [camera, src] of stills) toWebp(src, join(work, 'stills', `${camera}.webp`));
toWebp(stills.get('hero')!, join(work, 'poster.webp'), 1280);

const video = values.record ? null : findVideo(dir);
if (video) {
  encodeVideo(video, join(work, 'video.mp4'));
  console.log(`video: encoded ${video}`);
} else {
  console.log('video: none in the run, recording one');
  await recordVideo(join(work, 'world'), join(work, 'video.mp4'), values.headed);
}
writeFileSync(join(work, 'world.json'), JSON.stringify({ title, cameras: [...stills.keys()] }, null, 2) + '\n');
rmSync(join(work, '.captures'), { recursive: true, force: true });
rmSync(final, { recursive: true, force: true });
renameSync(work, final);
console.log(`${final}: "${title}", cameras ${[...stills.keys()].join(', ')}`);
