import { test } from 'node:test';
import assert from 'node:assert/strict';
import { episodePlayer } from '../src/lib/player.js';

const opts = { key: 'k', apiUrl: '/api' };

test('episodePlayer: a playable stream gets a player', () => {
  const r = episodePlayer({ episodeId: 7, streams: new Set([7]), ...opts });
  assert.deepEqual(r, { player: { episodeId: 7, apiUrl: '/api', key: 'k' }, off: null });
});

test('episodePlayer: no stream, or no key, switches the player off and says why', () => {
  assert.equal(episodePlayer({ episodeId: 7, streams: new Set(), ...opts }).off, 'Not available to play yet');
  assert.equal(episodePlayer({ episodeId: 7, survives: false, ...opts }).off, 'No recording is known to survive');
  assert.equal(episodePlayer({ episodeId: 7, streams: new Set([7]), key: '', apiUrl: '/api' }).player, null);
});
