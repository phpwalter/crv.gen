import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactCount, shortCount, playIndex, episodePlayFact, showRankFact, listenCounter, PLAY_THRESHOLD } from '../src/lib/plays.js';

test('compactCount rounds down and abbreviates', () => {
  assert.equal(compactCount(0), '0');
  assert.equal(compactCount(940), '940');
  assert.equal(compactCount(1000), '1,000');
  assert.equal(compactCount(1185), '1,185');
  assert.equal(compactCount(9999), '9,999');
  assert.equal(compactCount(48_210), '48K');
  assert.equal(compactCount(1_250_000), '1.2M');
});

test('playIndex hides counts under the threshold and picks the top five by rank', () => {
  const rows = [
    { id: 1, plays: 1185, rank: 1 }, { id: 2, plays: 1160, rank: 2 }, { id: 3, plays: 24, rank: null },
    { id: 4, plays: 300, rank: 3 }, { id: 5, plays: 0, rank: null },
    { id: 6, plays: 200, rank: 4 }, { id: 7, plays: 100, rank: 5 }, { id: 8, plays: 90, rank: 6 },
  ];
  const p = playIndex(rows);
  assert.equal(p.total, 1185 + 1160 + 24 + 300 + 200 + 100 + 90);
  assert.equal(p.played, 7);
  assert.deepEqual(p.top, [1, 2, 4, 6, 7]);
  assert.equal(p.byId.get(3).shown, false);
  assert.equal(p.byId.get(3).label, null);
  assert.equal(p.byId.get(1).label, '1,185');
  assert.equal(PLAY_THRESHOLD, 25);
});

test('episode Plays fact carries the show and site ranks; JSON-LD only when shown', () => {
  const p = playIndex({ episodes: [{ id: 1, plays: 1185, rank: 4, site_rank: 720 }, { id: 2, plays: 10, rank: null }, { id: 3, plays: 40, rank: 9, site_rank: 4100 }], meta: {} });
  assert.deepEqual(episodePlayFact(p.byId.get(1), { showTitle: 'Escape', showSlug: 'escape' }), {
    label: 'Plays', value: '1,185',
    notes: [{ text: '#4 in Escape', href: '/shows/escape/#most-played' }, { text: '#720 on the site' }],
  });
  assert.equal(episodePlayFact(p.byId.get(3), { showTitle: 'Escape', showSlug: 'escape' }).notes[0].href, '/shows/escape/#episodes-title');
  assert.equal(episodePlayFact(p.byId.get(2), { showTitle: 'Escape', showSlug: 'escape' }), null);
  assert.equal(listenCounter(p.byId.get(2)), null);
  assert.equal(listenCounter(p.byId.get(1)).userInteractionCount, 1185);
});

test('show Site rank fact from the API meta', () => {
  const p = playIndex({ episodes: [{ id: 1, plays: 500, rank: 1, site_rank: 9 }], meta: { site_rank: 16, site_ranked_shows: 32 } });
  assert.deepEqual(showRankFact(p), { label: 'Site rank', value: '#16', notes: [{ text: 'of 32 shows' }] });
  assert.equal(showRankFact(playIndex({ episodes: [], meta: {} })), null);
});

test('shortCount uses K and M', () => {
  assert.equal(shortCount(940), '940');
  assert.equal(shortCount(1000), '1K');
  assert.equal(shortCount(5870), '5.8K');
  assert.equal(shortCount(58_463), '58K');
  assert.equal(shortCount(1_250_000), '1.2M');
  assert.equal(shortCount(12_900_000), '12M');
});
