import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { stalePersonFolders, prunePersonPages, PERSON_PAGE_MARK } from '../src/build/prune.js';

const page = (name) => ({ name, isPersonPage: true });
const many = (n) => Array.from({ length: n }, (_, i) => `p${i}`);

test('a full run removes person pages for people no longer on file', () => {
  const r = stalePersonFolders([...many(20).map(page), page('edward-vincent-bracken')], many(20));
  assert.deepEqual(r, { remove: ['edward-vincent-bracken'], refused: false });
});

test('folders that are not person pages, and _placeholder, are never removed', () => {
  const r = stalePersonFolders([page('_placeholder'), { name: 'stray', isPersonPage: false }, page('a')], ['a']);
  assert.deepEqual(r.remove, []);
});

test('a named run removes only the named people', () => {
  const folders = [...many(20).map(page), page('gone-1'), page('gone-2')];
  assert.deepEqual(stalePersonFolders(folders, many(20), ['gone-2', 'p3']).remove, ['gone-2']);
});

test('far fewer people than pages: nothing is removed', () => {
  const r = stalePersonFolders(many(100).map(page), many(10));
  assert.deepEqual(r, { remove: [], refused: true });
});

test('prunePersonPages removes the folder with its images, and only that', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prune-'));
  for (const slug of [...many(12), 'gone']) {
    await fs.mkdir(path.join(root, slug));
    await fs.writeFile(path.join(root, slug, 'index.html'), `<html>${PERSON_PAGE_MARK}></article></html>`);
  }
  await fs.writeFile(path.join(root, 'gone', 'gone-640.webp'), 'x');
  await fs.mkdir(path.join(root, '_placeholder'));
  assert.deepEqual(await prunePersonPages({ active: many(12), root }), ['gone']);
  const left = (await fs.readdir(root)).sort();
  assert.equal(left.includes('gone'), false);
  assert.equal(left.includes('_placeholder'), true);
  assert.equal(left.length, 13);
  await fs.rm(root, { recursive: true, force: true });
});
