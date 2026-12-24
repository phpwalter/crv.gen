import { test } from 'node:test';
import assert from 'node:assert/strict';
import { characterPanel, MAIN_CHARACTERS } from '../src/lib/show-characters.js';

const perf = (name, slug, characters, episodes = 0) => ({ name, slug, episodes, characters, role: { code: 'actor', performer: true } });
const BASE = '/shows/the-saint/characters/';

test('main characters first; each in the panel has its own page; the list page is always linked', () => {
  const p = characterPanel({
    characters: [{ character_id: 2, name: 'Hoppy', description: 'Henchman' }, { character_id: 1, name: 'Simon Templar', is_main: true, description: 'The Saint' }],
    people: [perf('Vincent Price', 'vincent-price', ['Simon Templar'], 40), perf('Tom Conway', 'tom-conway', ['Simon Templar'], 12),
      { name: 'Writer', slug: 'w', characters: ['Hoppy'], role: { code: 'writer', performer: false } }],
    base: BASE,
  });
  assert.deepEqual(p.main.map((c) => c.name), ['Simon Templar', 'Hoppy']);
  assert.deepEqual(p.main[0].playedBy.map((x) => x.name), ['Vincent Price', 'Tom Conway']);
  assert.equal(p.main[0].playedBy[0].href, '/people/vincent-price/');
  assert.deepEqual(p.main[1].playedBy, []);            // a writer doesn't play a part
  assert.equal(p.href, BASE);
  assert.equal(p.main[0].href, `${BASE}simon-templar/`);
  assert.equal(p.pagesByName.get('Hoppy'), `${BASE}hoppy/`);
});

test('more than six: six with pages, the rest linked to their entry on the list page', () => {
  const characters = Array.from({ length: 9 }, (_, i) => ({ character_id: i + 1, name: `C${i + 1}` }));
  const p = characterPanel({ characters, people: [perf('A', 'a', ['C9'])], portraits: new Map([[5, { small: {} }]]), base: '/shows/x/characters/' });
  assert.equal(p.main.length, MAIN_CHARACTERS);
  assert.equal(p.total, 9);
  assert.deepEqual(p.main.slice(0, 2).map((c) => c.name), ['C9', 'C5']);   // played, then pictured
  assert.equal(p.main[0].href, '/shows/x/characters/c9/');
  const rest = p.all.slice(MAIN_CHARACTERS);
  assert.ok(rest.every((c) => c.page === null && c.href.startsWith('/shows/x/characters/#c')));
});

test('episode data, where logged, gives counts and the episode list', () => {
  const index = [{ id: 7, count: 2, line: '2 episodes', episodes: [{ id: 1, number: 1, title: 'A', href: '/e/1/' }, { id: 2, number: 2, title: 'B', href: '/e/2/' }],
    playedBy: [{ name: 'Richard Kollmar', href: '/people/richard-kollmar/', count: 2 }], uncredited: 0, mentioned: 0 }];
  const p = characterPanel({ characters: [{ character_id: 7, name: 'Boston Blackie' }], people: [perf('Chester Morris', 'chester-morris', ['Boston Blackie'], 5)], index, base: BASE });
  const c = p.main[0];
  assert.equal(c.count, 2);
  assert.equal(c.episodes.length, 2);
  assert.deepEqual(c.playedBy.map((x) => [x.name, x.count]), [['Richard Kollmar', 2], ['Chester Morris', null]]);
});
