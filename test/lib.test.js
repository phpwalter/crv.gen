import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, personSlug, personFolder } from '../src/lib/slug.js';
import { episodeSlug } from '../src/lib/episode-url.js';
import { dailyPick, localDate } from '../src/lib/daily-pick.js';

test('slugify', () => {
  assert.equal(slugify('The Shadow'), 'the-shadow');
  assert.equal(slugify('X Minus One'), 'x-minus-one');
  assert.equal(slugify("Ellery Queen's Minute Mysteries"), 'ellery-queens-minute-mysteries');
  assert.equal(slugify('Café & Crime'), 'cafe-and-crime');
});

test('episodeSlug', () => {
  assert.equal(episodeSlug({ number: 42, title: 'The Stolen Pearls' }), '042-the-stolen-pearls');
  assert.equal(episodeSlug({ number: 7, title: 'unknown' }), '007');
  assert.equal(episodeSlug({ number: 1234, title: '' }), '1234');
});

test('person slugs', () => {
  assert.equal(personSlug('Chester', 'Morris'), 'chester-morris');
  assert.equal(personFolder('Chester', 'Morris'), 'morris-chester');
});

test('dailyPick is stable for a date and order-independent', () => {
  const items = Array.from({ length: 50 }, (_, i) => ({ id: i + 1 }));
  const a = dailyPick(items, 6, '2026-12-11', 'shows');
  const b = dailyPick([...items].reverse(), 6, '2026-12-11', 'shows');
  assert.deepEqual(a, b);
  assert.equal(a.length, 6);
  assert.equal(new Set(a.map((x) => x.id)).size, 6);
});

test('dailyPick changes by date and salt', () => {
  const items = Array.from({ length: 50 }, (_, i) => ({ id: i + 1 }));
  const ids = (x) => x.map((i) => i.id).join();
  assert.notEqual(ids(dailyPick(items, 6, '2026-12-11', 'shows')), ids(dailyPick(items, 6, '2026-12-12', 'shows')));
  assert.notEqual(ids(dailyPick(items, 6, '2026-12-11', 'shows')), ids(dailyPick(items, 6, '2026-12-11', 'genres')));
});

test('dailyPick with fewer items than requested', () => {
  assert.equal(dailyPick([{ id: 1 }, { id: 2 }], 4, '2026-12-11').length, 2);
});

test('localDate uses the site time zone', () => {
  const t = new Date('2026-12-12T03:00:00Z');   // 9pm on the 11th in Chicago
  assert.equal(localDate('America/Chicago', t), '2026-12-11');
  assert.equal(localDate('UTC', t), '2026-12-12');
});

test('survival splits the episodes into ours, elsewhere, lost and not known', async () => {
  const { survival } = await import('../src/lib/stock.js');
  const counts = (...a) => survival(...a).parts.map((p) => `${p.count} ${p.label}`);
  assert.deepEqual(counts(526, { episodes_surviving: 185, episodes_on_hand: 147, episodes_lost: 341 }), ['147 In Our Collection', '38 Survive Elsewhere', '341 Known Lost']);
  assert.deepEqual(counts(1361, { episodes_surviving: 1186 }), ['0 In Our Collection', '1186 Survive Elsewhere', '175 Not Known']);
  assert.deepEqual(counts(12, {}), ['0 In Our Collection', '12 Not Known']);
  assert.deepEqual(survival(4, { episodes_surviving: '3', episodes_on_hand: '1' }).parts.map((p) => [p.x, p.width]), [[0, 25], [25, 50], [75, 25]]);
  assert.ok(survival(782, { episodes_surviving: 743, episodes_on_hand: 2 }).parts[0].width > 0.9, 'two of 782 can still be seen');
  assert.deepEqual(survival(0, { episodes_surviving: 5 }), { total: 0, parts: [] });
});

import { byYear, episodeRows } from '../src/build/shows.js';

test('byYear: oldest year first, undated last, order kept within a year', () => {
  const rows = [
    { id: 1, released: '1948-01-05' }, { id: 2, released: null }, { id: 3, released: '1947-12-29' }, { id: 4, released: '1948-01-12' },
  ];
  const g = byYear(rows);
  assert.deepEqual(g.map((x) => x.year), ['1947', '1948', 'Date unknown']);
  assert.deepEqual(g[1].rows.map((r) => r.id), [1, 4]);
  assert.equal(g[2].id, 'y-unknown');
});

test('episodeRows: listen is set only for episodes with a playable stream', () => {
  const rows = episodeRows({ card: { slug: 'x' }, episodes: [{ id: 5, episode_number: 1, title: 'A' }, { id: 6, episode_number: 2, title: 'B' }], streams: new Set([6]) });
  assert.deepEqual(rows.map((r) => r.listen), [false, true]);
});

test('a show credit that names the part shows it on the person page line', async () => {
  const { creditsByShow, showCreditLine } = await import('../src/lib/person-text.js');
  const [g] = creditsByShow({ show_credits: [{ show_slug: 'abbott-and-costello', show: 'Abbott and Costello', role: 'Actor', characters: ['Mrs. Niles'] }] });
  assert.deepEqual(g.byRole[0].characters, ['Mrs. Niles']);
  assert.equal(showCreditLine(g), 'Actor · series credit · as Mrs. Niles');
  const [h] = creditsByShow({ show_credits: [{ show_slug: 'x', show: 'X', role: 'Writer', characters: null }] });
  assert.equal(showCreditLine(h), 'Writer · series credit');
});
