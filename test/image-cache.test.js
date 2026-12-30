import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { hasSize, staleWidthFiles, removeStaleWidths } from '../src/images/cache.js';

test('other widths of the same set are stale; other sets and the kept widths are not', () => {
  const names = ['x-banner-560.webp', 'x-banner-1031.webp', 'x-banner-1057.webp', 'x-card-400.webp',
    'x-card-mobile-480.webp', 'x-banner-og.jpg', 'index.html', 'x-banner-full-560.webp'];
  assert.deepEqual(staleWidthFiles(names, 'x-banner', [560, 1057]), ['x-banner-1031.webp']);
  assert.deepEqual(staleWidthFiles(names, 'x-card', [400, 800]), []);
});

test('a person portrait set never matches the thumbnail set beside it', () => {
  assert.deepEqual(staleWidthFiles(['ann-320.webp', 'ann-thumb-96.webp', 'ann-1000.webp'], 'ann', [320, 640]), ['ann-1000.webp']);
});

test('names with regex characters are matched literally', () => {
  assert.deepEqual(staleWidthFiles(['a.b-10.webp', 'axb-10.webp'], 'a.b', [20]), ['a.b-10.webp']);
});

test('removeStaleWidths deletes only stale widths, and a missing folder is fine', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'crv-cache-'));
  for (const n of ['s-banner-560.webp', 's-banner-1031.webp', 's-card-400.webp']) await fs.writeFile(path.join(dir, n), '');
  assert.deepEqual(await removeStaleWidths(dir, 's-banner', [560, 1057]), ['s-banner-1031.webp']);
  assert.deepEqual((await fs.readdir(dir)).sort(), ['s-banner-560.webp', 's-card-400.webp']);
  assert.deepEqual(await removeStaleWidths(path.join(dir, 'nope'), 's-banner', [560]), []);
  await fs.rm(dir, { recursive: true, force: true });
});

test('hasSize spots an output made by an older crop', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'crv-cache-'));
  const file = path.join(dir, 'a.webp');
  await sharp({ create: { width: 560, height: 188, channels: 3, background: '#000' } }).webp().toFile(file);
  assert.equal(await hasSize(file, { width: 560, height: 188 }), true);
  assert.equal(await hasSize(file, { width: 560, height: 197 }), false);
  assert.equal(await hasSize(path.join(dir, 'missing.webp'), { width: 1, height: 1 }), false);
  await fs.rm(dir, { recursive: true, force: true });
});

test('a file checked with hasSize can be overwritten straight after (no open handle left)', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'crv-cache-'));
  const file = path.join(dir, 'b.webp');
  await sharp({ create: { width: 40, height: 20, channels: 3, background: '#000' } }).webp().toFile(file);
  assert.equal(await hasSize(file, { width: 10, height: 5 }), false);
  await sharp({ create: { width: 10, height: 5, channels: 3, background: '#fff' } }).webp().toFile(file);
  assert.equal(await hasSize(file, { width: 10, height: 5 }), true);
  await fs.rm(dir, { recursive: true, force: true });
});
