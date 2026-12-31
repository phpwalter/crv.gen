import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stock, lead, countLine, genreKind, sourceList } from '../src/lib/stock.js';
import { showLook, LOOKS } from '../src/lib/show-look.js';
import { peopleIndex, searchIndex } from '../src/build/search.js';
import { menuTabs } from '../src/build/genres.js';
import { letters, letterOf, relatedShows } from '../src/build/shows.js';
import { coverSize, initials, jsonLd, templates } from '../src/render/env.js';

test('"to play" is only said of episodes with a working stream', () => {
  assert.equal(stock({ logged: 1399, onHand: 787, streams: 787 }).label, '787 of 1,399 to play');
  assert.equal(stock({ logged: 441, onHand: 153, streams: 0 }).label, '153 of 441 in collection');
  assert.equal(stock({ logged: 40, onHand: 40 }).label, 'All 40 in collection');
  assert.equal(stock({ logged: 1, onHand: 1, streams: 1 }).label, '1 episode to play');
  assert.deepEqual(stock({ logged: 78 }), { kind: 'none', count: 0, total: 78, percent: 0, label: 'No audio yet' });
  assert.equal(stock({ logged: 0, onHand: 5 }).label, 'All 5 in collection');
});

test('stored text cannot end the JSON-LD script block', () => {
  const item = { name: '</script><script>alert(1)</script>' };
  assert.ok(!jsonLd(item).includes('<'));
  assert.deepEqual(JSON.parse(jsonLd(item)), item);
  for (const layout of ['base', 'page']) {
    const html = templates().render(`layouts/${layout}.njk`, { jsonld: [item], site: {}, page: {}, assets: {} });
    assert.ok(html.includes('\\u003c/script>') && !html.includes('<script>alert(1)'), layout);
  }
});

test('count line', () => {
  assert.equal(countLine(56, 1), '56 shows, 1 in the collection');
  assert.equal(countLine(1, 0), '1 show');
  assert.equal(countLine(56, 1, genreKind({ slug: 'detective', name: 'Detective' })), '56 detective radio shows, 1 in the collection');
  assert.equal(countLine(12, 0, genreKind({ slug: 'westerns', name: 'Westerns' })), '12 radio westerns');
});

test('lead takes whole sentences and does not stop at an abbreviation', () => {
  assert.equal(lead('The long adventures of Dr. Kildare ran for years. More.'), 'The long adventures of Dr. Kildare ran for years.');
  assert.equal(lead('No full stop here'), 'No full stop here');
  assert.equal(lead(null), '');
  assert.ok(lead('word '.repeat(200)).endsWith('…'));
});

test('every show has a look that exists', () => {
  assert.equal(showLook({ slug: 'tarzan', genre: 'adventure' }), 'comic');
  assert.equal(showLook({ slug: 'captain-midnight', genre: 'adventure' }), 'tv');
  assert.equal(showLook({ slug: 'x', genre: null }), 'playbill');
  for (const genre of ['detective', 'soaps', 'horror', 'westerns', 'comedy']) assert.ok(LOOKS.includes(showLook({ slug: 'x', genre })));
});

test('letters: numbers first, each once', () => {
  assert.equal(letterOf({ sortKey: '21st precinct' }), '0–9');
  assert.deepEqual(letters(['B', 'A', '0–9', 'B']), [{ label: '0–9', id: 'l-0' }, { label: 'A', id: 'l-A' }, { label: 'B', id: 'l-B' }]);
});

test('related shows: same genre, with art, never the show itself', () => {
  const c = (slug, genre, count, img = {}) => ({ slug, genre, img, sortKey: slug, stock: { count } });
  const me = c('me', 'mystery', 1);
  assert.deepEqual(relatedShows(me, [me, c('b', 'mystery', 0), c('a', 'mystery', 9), c('x', 'comedy', 9), c('n', 'mystery', 9, null)]).map((s) => s.slug), ['a', 'b']);
});

test('search index skips untitled episodes and links to the episode page', () => {
  const shows = [{ slug: 'escape', title: 'Escape', genre: 'adventure', years: '1947–1954', stock: { label: '211 of 230 in collection', kind: 'have' }, img: { srcset: '/a-400.webp 400w, /a-800.webp 800w' } }];
  const episodes = new Map([['escape', [{ id: 1, episode_number: 42, title: 'Three Skeleton Key', released: '1949-11-15', released_precision: 'day', on_hand: true }, { id: 3, episode_number: 44, title: 'Leiningen', released: '1948-01-01', released_precision: 'year' }, { id: 2, episode_number: 43, title: 'Unknown' }]]]);
  const { s, e } = searchIndex(shows, episodes, new Map([['adventure', 'Adventure']]));
  assert.equal(s[0][2], 'Adventure');
  assert.equal(s[0][6], '/a-400.webp');
  assert.deepEqual(e, [[0, 'Three Skeleton Key', '042-three-skeleton-key', 19491115, 1], [0, 'Leiningen', '044-leiningen', 1948, 0]]);
});

test('the actor and character searches list performers once, with the shows they did most in first', () => {
  const actor = (slug, episodes, performer = true) => ({ slug, name: slug.toUpperCase(), episodes, role: { performer }, characters: episodes === 7 ? ['Hero'] : null });
  const { a, c } = peopleIndex([{ slug: 'x' }, { slug: 'y' }],
    new Map([['x', [actor('ann', 2), actor('bob', 9, false)]], ['y', [actor('ann', 0), actor('ann', 7)]]]),
    new Map([['y', [{ id: 5, name: 'Hero', picture: '/h-96.webp' }]]]));
  assert.deepEqual(a, [['ann', 'ANN', [1, 0], 0]]);
  assert.deepEqual(c, [[1, 'Hero', 5, '/h-96.webp', 'ANN']]);
});

test('the top menu runs from A to Z and ends with All, never Other', () => {
  const tabs = menuTabs([{ slug: 'westerns', name: 'Westerns' }, { slug: 'comedy', name: 'Comedy' }, { slug: 'other', name: 'Other' }], 'comedy');
  assert.deepEqual(tabs.map((x) => x.name), ['Comedy', 'Westerns', 'All']);
  assert.deepEqual(tabs.map((x) => x.current), [true, false, false]);
  assert.equal(tabs.at(-1).href, '/shows/');
  assert.equal(menuTabs([], 'all')[0].current, true);
});

test('cover lettering shrinks with the length of the name', () => {
  assert.ok(coverSize('Escape') > coverSize('The Adventures of Philip Marlowe'));
});

test('initials stand in for a missing portrait', () => {
  assert.equal(initials('Carlton E. Morse'), 'CM');
  assert.equal(initials('Élodie'), 'É');
});

test('each source is listed once', () => {
  const d = { source: 'Dunning', url: 'u' };
  assert.deepEqual(sourceList([d, { ...d }, { ...d, notes: 'p. 2' }, {}]), [d, { ...d, notes: 'p. 2' }]);
  assert.deepEqual(sourceList(null), []);
  assert.deepEqual(sourceList([{ ...d, notes: 'Chosen by hand, V0111' }]), [{ ...d, notes: null }]);
});
