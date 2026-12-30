import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showAlt, genreAlt, inCollection, pickShows } from '../src/build/home.js';

test('alt text matches the card lettering', () => {
  assert.equal(showAlt({ title: 'The Shadow', firstYear: 1930, lastYear: 1954 }), 'The Shadow, 1930–1954');
  assert.equal(showAlt({ title: 'X', firstYear: 1, lastYear: 2, cardAlt: 'Override' }), 'Override');
  assert.equal(showAlt({ title: 'The Black Book', firstYear: 1952, lastYear: 1952 }), 'The Black Book, 1952');
  assert.equal(showAlt({ title: 'Agatha Christie', firstYear: null, lastYear: null }), 'Agatha Christie');
  assert.equal(genreAlt({ name: 'Soap Opera', cardAlt: 'Soaps' }), 'Soaps');
  assert.equal(genreAlt({ name: 'Soaps' }), 'Soaps');
  assert.equal(genreAlt({ name: 'Horror' }), 'Horror');
});

test('the home shelf holds only shows with recordings, the fullest first', () => {
  const show = (slug, kind, count) => ({ slug, sortKey: slug, stock: { kind, count } });
  const shows = [show('few', 'have', 3), show('empty', 'none', 0), show('many', 'play', 787), show('also-few', 'have', 3)];
  assert.deepEqual(inCollection(shows).map((s) => s.slug), ['many', 'also-few', 'few']);
});

test('the design site shows the listed shows in their order, and names one that is not on the site', () => {
  const shows = [{ slug: 'escape' }, { slug: 'lux' }];
  assert.deepEqual(pickShows(shows, ['lux', 'escape']).map((s) => s.slug), ['lux', 'escape']);
  assert.throws(() => pickShows(shows, ['lucks']), /lucks/);
});
