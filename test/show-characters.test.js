import { test } from 'node:test';
import assert from 'node:assert/strict';
import { characterPanel, MAIN_CHARACTERS } from '../src/lib/show-characters.js';

const perf = (name, slug, characters, episodes = 0) => ({ name, slug, episodes, characters, role: { code: 'actor', performer: true } });

test('main characters first, who played them, no list link for six or fewer', () => {
  const p = characterPanel({
    characters: [{ character_id: 2, name: 'Hoppy', description: 'Henchman' }, { character_id: 1, name: 'Simon Templar', is_main: true, description: 'The Saint' }],
    people: [perf('Vincent Price', 'vincent-price', ['Simon Templar'], 40), perf('Tom Conway', 'tom-conway', ['Simon Templar'], 12),
      { name: 'Writer', slug: 'w', characters: ['Hoppy'], role: { code: 'writer', performer: false } }],
  });
  assert.deepEqual(p.main.map((c) => c.name), ['Simon Templar', 'Hoppy']);
  assert.deepEqual(p.main[0].playedBy.map((x) => x.name), ['Vincent Price', 'Tom Conway']);
  assert.equal(p.main[0].playedBy[0].href, '/people/vincent-price/');
  assert.deepEqual(p.main[1].playedBy, []);            // a writer doesn't play a part
  assert.equal(p.href, null);
  assert.equal(p.main[0].href, null);
});

test('more than six: six in the panel, all on the list page, linked to their entries', () => {
  const characters = Array.from({ length: 9 }, (_, i) => ({ character_id: i + 1, name: `C${i + 1}` }));
  const p = characterPanel({ characters, people: [perf('A', 'a', ['C9'])], portraits: new Map([[5, { small: {} }]]), listHref: '/shows/x/characters/' });
  assert.equal(p.main.length, MAIN_CHARACTERS);
  assert.equal(p.total, 9);
  assert.equal(p.href, '/shows/x/characters/');
  assert.deepEqual(p.main.slice(0, 2).map((c) => c.name), ['C9', 'C5']);   // played, then pictured
  assert.equal(p.main[0].href, '/shows/x/characters/#c9');
  assert.equal(p.all.length, 9);
});
