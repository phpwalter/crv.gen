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
