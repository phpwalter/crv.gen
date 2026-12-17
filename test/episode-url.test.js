import { test } from 'node:test';
import assert from 'node:assert/strict';
import { episodeSlug, episodePath } from '../src/lib/episode-url.js';

test('episode URLs', () => {
  assert.equal(episodeSlug({ number: 45, title: "The Horse That Wasn't For Sale", id: 938 }), '045-the-horse-that-wasnt-for-sale');
  assert.equal(episodeSlug({ number: 1399, title: 'The Boatman And The Devil', id: 1 }), '1399-the-boatman-and-the-devil');
  assert.equal(episodeSlug({ number: 12, title: 'unknown', id: 7 }), '012');
  assert.equal(episodeSlug({ number: 12, title: null, id: 7 }), '012');
  assert.equal(episodeSlug({ number: null, title: 'Lost One', id: 77 }), 'id77-lost-one');
  assert.equal(episodePath('escape', { number: 42, title: 'Three Skeleton Key', id: 5 }), '/shows/escape/episodes/042-three-skeleton-key/');
});
