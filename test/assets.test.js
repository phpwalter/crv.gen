import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { findShowFolder, findImage } from '../src/lib/assets.js';

test('findShowFolder and findImage', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'crv-'));
  const show = path.join(root, 'shows', 'detective', 'boston-blackie');
  await fs.mkdir(show, { recursive: true });
  await fs.writeFile(path.join(show, 'boston-blackie-card.webp'), '');

  assert.equal(await findShowFolder(root, 'boston-blackie', 'detective'), show);
  // genre in the database differs from the folder: still found
  assert.equal(await findShowFolder(root, 'boston-blackie', 'mystery'), show);
  assert.equal(await findShowFolder(root, 'boston-blackie'), show);
  assert.equal(await findShowFolder(root, 'the-shadow', 'mystery'), null);

  assert.equal(await findImage(show, 'boston-blackie', 'card'), path.join(show, 'boston-blackie-card.webp'));
  assert.equal(await findImage(show, 'boston-blackie', 'hero'), null);
  await fs.rm(root, { recursive: true, force: true });
});
