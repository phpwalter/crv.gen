import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedLinks } from '../src/lib/shared-episode.js';

const wotw = {
  episode_id: 25470, episode_number: 1, title: 'War of the Worlds', released: '1938-10-30',
  show: { slug: 'war-of-worlds', title: 'The War of the Worlds' },
  home: { slug: 'mercury-theatre', title: 'The Mercury Theatre on the Air', episode_number: 17 },
  other_productions: [{ relation: 'later', episode_id: 25436, episode_number: 910, title: 'War of the Worlds', released: '1955-02-08',
    show: { slug: 'lux', title: 'Lux Radio Theatre' } }],
};

test('a shared episode points home, to its number on the owning show', () => {
  const { home, others, presentedAs } = sharedLinks({ ...wotw,
    presented_as: [{ show: { slug: 'war-of-worlds', title: 'The War of the Worlds' }, episode_number: 1 }] });
  assert.deepEqual(presentedAs, []);  // never links to itself
  assert.equal(home.href, '/shows/mercury-theatre/episodes/017-war-of-the-worlds/');
  assert.equal(home.number, 17);
  assert.equal(others[0].href, '/shows/lux/episodes/910-war-of-the-worlds/');
  assert.equal(others[0].relation, 'later');
});

test('the owning episode lists the shows that present it', () => {
  const { home, presentedAs } = sharedLinks({ ...wotw, episode_number: 17, home: null,
    show: { slug: 'mercury-theatre', title: 'The Mercury Theatre on the Air' },
    presented_as: [{ show: { slug: 'war-of-worlds', title: 'The War of the Worlds' }, episode_number: 1 }] });
  assert.equal(home, null);
  assert.equal(presentedAs[0].href, '/shows/war-of-worlds/episodes/001-war-of-the-worlds/');
});

test('ordinary episodes have none', () => {
  assert.deepEqual(sharedLinks({ title: 'x' }), { home: null, presentedAs: [], others: [] });
});
