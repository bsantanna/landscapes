import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cameraId, resolveContained } from './path-safety.mjs';
import { escapeMarkdown } from './report-utils.mjs';

const API = 'https://commons.wikimedia.org/w/api.php';
const IMAGE_HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org']);
const DEFAULT_MAX_BYTES = 25 * 1024 * 1024;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

export function isAllowedImageUrl(value, finalValue = value) {
  const parse = (input) => {
    try {
      return new URL(input);
    } catch {
      return null;
    }
  };
  return [value, finalValue].every((input) => {
    const url = parse(input);
    return url && url.protocol === 'https:' && IMAGE_HOSTS.has(url.hostname)
      && !url.username && !url.password && (!url.port || url.port === '443');
  });
}

export function validateImage(buffer, contentType, maxBytes = DEFAULT_MAX_BYTES) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error('Image is empty or exceeds the byte limit');
  }
  const type = String(contentType).split(';', 1)[0].trim().toLowerCase();
  let extension;
  if (type === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) extension = 'jpg';
  if (type === 'image/png' && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) extension = 'png';
  if (type === 'image/webp' && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') extension = 'webp';
  if (!extension) throw new Error('Image MIME type and signature do not match JPEG, PNG, or WebP');
  return extension;
}

function plain(value) {
  return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function licenseOf(metadata) {
  const short = plain(metadata.LicenseShortName?.value);
  const code = plain(metadata.License?.value).toLowerCase();
  const value = `${short} ${code}`.toLowerCase();
  if (/\bnc\b|non-?commercial|\bnd\b|no-?deriv/.test(value)) return null;
  if (/cc0|public domain|^pd\b|\bpd-|pdm/.test(value)) return short || 'Public domain';
  if (/cc[- ]by[- ]sa|cc-by-sa/.test(value)) return short || 'CC BY-SA';
  if (/cc[- ]by\b|cc-by-\d/.test(value)) return short || 'CC BY';
  return null;
}

function slug(value) {
  return plain(value).toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'reference';
}

async function fetchWithTimeout(fetchImpl, url, options, timeoutMs) {
  return fetchImpl(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
}

async function readLimited(response, maxBytes) {
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.length;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Image exceeds the byte limit');
      }
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error('Image exceeds the byte limit');
  return buffer;
}

async function downloadImage(fetchImpl, initialUrl, { maxBytes, timeoutMs }) {
  let current = initialUrl;
  for (let redirectCount = 0; redirectCount <= 5; redirectCount++) {
    if (!isAllowedImageUrl(current)) throw new Error('Refusing a non-Wikimedia or insecure image URL');
    const response = await fetchWithTimeout(fetchImpl, current, { redirect: 'manual' }, timeoutMs);
    if (REDIRECTS.has(response.status)) {
      if (redirectCount === 5) throw new Error('Too many image redirects');
      const location = response.headers.get('location');
      if (!location) throw new Error('Image redirect has no location');
      current = new URL(location, current).href;
      if (!isAllowedImageUrl(current)) throw new Error('Image redirect left the allowed Wikimedia hosts');
      continue;
    }
    if (!response.ok) throw new Error(`Image request failed with HTTP ${response.status}`);
    if (response.url && !isAllowedImageUrl(current, response.url)) throw new Error('Image response URL is not allowed');
    const buffer = await readLimited(response, maxBytes);
    return { buffer, extension: validateImage(buffer, response.headers.get('content-type') || '', maxBytes) };
  }
  throw new Error('Image redirect limit exceeded');
}

async function searchCommons(fetchImpl, query, timeoutMs) {
  const url = new URL(API);
  url.search = new URLSearchParams({
    format: 'json',
    origin: '*',
    action: 'query',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiurlwidth: '1600',
  }).toString();
  const response = await fetchWithTimeout(fetchImpl, url, {}, timeoutMs);
  if (!response.ok) throw new Error(`Commons API returned HTTP ${response.status}`);
  const data = await response.json();
  const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const items = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime || '')) continue;
    if (info.width < 1000 || info.width < info.height * 0.9) continue;
    const license = licenseOf(info.extmetadata || {});
    if (!license) continue;
    items.push({
      title: plain(page.title).replace(/^File:/, ''),
      page: plain(info.descriptionurl),
      url: info.thumburl || info.url,
      author: plain(info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value || 'unknown'),
      license,
      query,
    });
  }
  return items;
}

export async function collectReferences({ plan, outRoot, fetchImpl = globalThis.fetch, maxBytes = DEFAULT_MAX_BYTES, timeoutMs = 10000, per = 2 }) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) throw new TypeError('Reference plan must be an object');
  if (typeof fetchImpl !== 'function') throw new TypeError('A fetch implementation is required');
  fs.mkdirSync(outRoot, { recursive: true });
  const root = resolveContained(outRoot, '.');
  const credits = [];
  for (const [shot, queries] of Object.entries(plan)) {
    const id = cameraId(shot);
    if (!Array.isArray(queries) || queries.length === 0 || queries.some((query) => typeof query !== 'string' || !query.trim())) {
      throw new TypeError(`Reference queries for ${id} must be non-empty strings`);
    }
    const directory = resolveContained(root, id);
    fs.mkdirSync(directory, { recursive: true });
    resolveContained(root, id);
    let saved = 0;
    const seen = new Set();
    for (const query of queries) {
      if (saved >= per) break;
      const items = await searchCommons(fetchImpl, query.trim(), timeoutMs);
      for (const item of items) {
        if (saved >= per) break;
        const identity = item.page || item.url;
        if (seen.has(identity)) continue;
        seen.add(identity);
        const { buffer, extension } = await downloadImage(fetchImpl, item.url, { maxBytes, timeoutMs });
        const filename = `${String(saved + 1).padStart(2, '0')}-${slug(item.title)}.${extension}`;
        const target = resolveContained(root, path.relative(root, path.join(directory, filename)));
        fs.writeFileSync(target, buffer);
        credits.push(`| ${escapeMarkdown(id)}/${escapeMarkdown(filename)} | ${escapeMarkdown(item.title)} | ${escapeMarkdown(item.author)} | ${escapeMarkdown(item.license)} | ${escapeMarkdown(item.page)} | ${escapeMarkdown(query)} |`);
        saved++;
      }
    }
  }
  const creditsPath = resolveContained(root, 'CREDITS.md');
  const header = [
    '# Reference credits',
    '',
    '| File | Title | Author | License | Source | Search |',
    '|---|---|---|---|---|---|',
  ];
  fs.writeFileSync(creditsPath, `${header.concat(credits.sort()).join('\n')}\n`);
}

async function main(argv) {
  let planPath;
  let outRoot = 'refs';
  let plan = {};
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === '--plan') {
      planPath = argv[++index];
    } else if (argument === '--out') {
      outRoot = argv[++index];
    } else if (argument === '--shot') {
      const name = argv[++index];
      const queries = [];
      while (index + 1 < argv.length && !argv[index + 1].startsWith('--')) queries.push(argv[++index]);
      plan[name] = queries;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  if (planPath) {
    if (Object.keys(plan).length) throw new Error('Use either --plan or --shot, not both');
    plan = JSON.parse(fs.readFileSync(path.resolve(planPath), 'utf8'));
  }
  if (!Object.keys(plan).length) throw new Error('Usage: node refs.mjs --plan <file> [--out refs] | --shot <name> <query...>');
  await collectReferences({ plan, outRoot });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
