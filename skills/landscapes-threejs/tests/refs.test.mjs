import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { collectReferences, isAllowedImageUrl, validateImage } from '../scripts/refs.mjs';

const IMAGE_URL = 'https://upload.wikimedia.org/lake.jpg';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0x00]);

function tempDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'landscapes-refs-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function payload(imageUrl = IMAGE_URL) {
  return {
    query: {
      pages: {
        1: {
          title: 'File:Lake | Dusk.jpg',
          imageinfo: [{
            mime: 'image/jpeg',
            width: 2000,
            height: 1000,
            thumburl: imageUrl,
            descriptionurl: 'https://commons.wikimedia.org/wiki/File:Lake.jpg',
            extmetadata: {
              LicenseShortName: { value: 'CC BY' },
              Artist: { value: 'A | Photographer' },
            },
          }],
        },
      },
    },
  };
}

function jsonResponse(data) {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => data,
  };
}

function imageResponse(buffer = JPEG, type = 'image/jpeg', url = IMAGE_URL) {
  return {
    ok: true,
    status: 200,
    url,
    headers: new Headers({ 'content-type': type }),
    arrayBuffer: async () => Uint8Array.from(buffer).buffer,
  };
}

function dummyFetch(image = imageResponse()) {
  return async (input) => {
    const url = String(input);
    if (url.startsWith('https://commons.wikimedia.org/')) return jsonResponse(payload());
    if (url === IMAGE_URL) return image;
    throw new Error(`Unexpected fetch: ${url}`);
  };
}

test('isAllowedImageUrl requires HTTPS Wikimedia image hosts and safe redirects', () => {
  assert.equal(isAllowedImageUrl(IMAGE_URL), true);
  assert.equal(isAllowedImageUrl('https://thumb.wikimedia.org/image.webp'), true);
  assert.equal(isAllowedImageUrl('http://upload.wikimedia.org/lake.jpg'), false);
  assert.equal(isAllowedImageUrl('https://upload.wikimedia.org.evil.example/lake.jpg'), false);
  assert.equal(isAllowedImageUrl('https://upload.wikimedia.org:444/lake.jpg'), false);
  assert.equal(isAllowedImageUrl('https://user@upload.wikimedia.org/lake.jpg'), false);
  assert.equal(isAllowedImageUrl(IMAGE_URL, 'https://evil.example/lake.jpg'), false);
});

test('validateImage checks MIME, signatures, and byte limits', () => {
  assert.equal(validateImage(JPEG, 'image/jpeg'), 'jpg');
  assert.equal(validateImage(Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'image/png'), 'png');
  assert.equal(validateImage(Buffer.from('RIFF0000WEBP'), 'image/webp'), 'webp');
  assert.throws(() => validateImage(JPEG, 'text/plain'));
  assert.throws(() => validateImage(Buffer.from('not an image'), 'image/jpeg'));
  assert.throws(() => validateImage(Buffer.concat([JPEG, Buffer.alloc(7)]), 'image/jpeg', 10));
});

test('collectReferences writes contained images and escaped credits', async (t) => {
  const outRoot = tempDirectory(t);
  await collectReferences({ plan: { hero: ['lake dusk'] }, outRoot, fetchImpl: dummyFetch() });
  const files = fs.readdirSync(path.join(outRoot, 'hero')).filter((file) => file.endsWith('.jpg'));
  assert.equal(files.length, 1);
  const credits = fs.readFileSync(path.join(outRoot, 'CREDITS.md'), 'utf8');
  assert.ok(credits.includes('hero/'));
  assert.ok(credits.includes('\\|'));
  assert.ok(credits.includes('A \\| Photographer'));
});

test('collectReferences rejects traversal shot names before fetching', async (t) => {
  const outRoot = tempDirectory(t);
  await assert.rejects(
    collectReferences({ plan: { '../outside': ['lake'] }, outRoot, fetchImpl: dummyFetch() }),
    /Camera ID/,
  );
  assert.equal(fs.existsSync(path.join(path.dirname(outRoot), 'outside')), false);
});

test('collectReferences rejects an off-host image redirect', async (t) => {
  const outRoot = tempDirectory(t);
  const fetchImpl = async (input) => {
    const url = String(input);
    if (url.startsWith('https://commons.wikimedia.org/')) return jsonResponse(payload());
    if (url === IMAGE_URL) {
      return { ok: false, status: 302, url, headers: new Headers({ location: 'https://evil.example/lake.jpg' }) };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };
  await assert.rejects(collectReferences({ plan: { hero: ['lake'] }, outRoot, fetchImpl }));
  assert.equal(fs.existsSync(path.join(outRoot, 'hero', '01-lake-dusk.jpg')), false);
});

test('collectReferences enforces the response byte cap', async (t) => {
  const outRoot = tempDirectory(t);
  const large = Buffer.concat([JPEG, Buffer.alloc(7)]);
  await assert.rejects(
    collectReferences({ plan: { hero: ['lake'] }, outRoot, fetchImpl: dummyFetch(imageResponse(large)), maxBytes: 10 }),
  );
});
