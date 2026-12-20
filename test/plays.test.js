import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactCount, playIndex, episodePlayLine, listenCounter, PLAY_THRESHOLD } from '../src/lib/plays.js';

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

test('episode line and JSON-LD only when shown', () => {
  const p = playIndex([{ id: 1, plays: 1185, rank: 4 }, { id: 2, plays: 10, rank: null }, { id: 3, plays: 40, rank: 9 }]);
  assert.deepEqual(episodePlayLine(p.byId.get(1), { showTitle: 'Escape', showSlug: 'escape' }), {
    label: '1,185 plays', rank: 4, rankLabel: '#4 most played Escape episode', rankHref: '/shows/escape/#most-played',
  });
  assert.equal(episodePlayLine(p.byId.get(3), { showTitle: 'Escape', showSlug: 'escape' }).rankHref, '/shows/escape/#episodes-title');
  assert.equal(episodePlayLine(p.byId.get(2), { showTitle: 'Escape', showSlug: 'escape' }), null);
  assert.equal(listenCounter(p.byId.get(2)), null);
  assert.equal(listenCounter(p.byId.get(1)).userInteractionCount, 1185);
});
