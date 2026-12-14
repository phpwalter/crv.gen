import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundedPlus, showAlt, genreAlt } from '../src/build/home.js';

test('roundedPlus', () => {
  assert.equal(roundedPlus(42), '42');
  assert.equal(roundedPlus(214), '200+');
  assert.equal(roundedPlus(999), '900+');
  assert.equal(roundedPlus(5370), '5,000+');
  assert.equal(roundedPlus(12750), '12,000+');
});

test('alt text matches the card lettering', () => {
  assert.equal(showAlt({ title: 'The Shadow', firstYear: 1930, lastYear: 1954 }), 'The Shadow, 1930–1954');
  assert.equal(showAlt({ title: 'X', firstYear: 1, lastYear: 2, cardAlt: 'Override' }), 'Override');
  assert.equal(showAlt({ title: 'The Black Book', firstYear: 1952, lastYear: 1952 }), 'The Black Book, 1952');
  assert.equal(showAlt({ title: 'Agatha Christie', firstYear: null, lastYear: null }), 'Agatha Christie');
  assert.equal(genreAlt({ name: 'Soap Opera', cardAlt: 'Soaps' }), 'Soaps');
  assert.equal(genreAlt({ name: 'Soaps' }), 'Soaps');
  assert.equal(genreAlt({ name: 'Horror' }), 'Horror');
});
