import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitDescription, fitTitle, DESCRIPTION_MAX } from '../src/lib/seo-text.js';

test('fitDescription keeps short text', () => {
  assert.equal(fitDescription('Short enough.'), 'Short enough.');
});

test('fitDescription keeps whole sentences when it can', () => {
  const t = 'Strange tales, sinister narrators and twists you never saw coming. '
    + 'Mystery radio kept audiences guessing with stories of crime, fate and the unexplained, told by voices that became legends.';
  const d = fitDescription(t);
  assert.ok(d.length <= DESCRIPTION_MAX, d.length);
  assert.ok(d.endsWith('.') || d.endsWith('…'));
});

test('fitDescription cuts at a word with an ellipsis', () => {
  const d = fitDescription('word '.repeat(60));
  assert.ok(d.length <= DESCRIPTION_MAX && d.endsWith('…'));
});

test('fitTitle picks the first that fits', () => {
  assert.equal(fitTitle('x'.repeat(80), 'short'), 'short');
  assert.equal(fitTitle('a', 'b'), 'a');
});

test('fitTitle cuts the last candidate at a word when nothing fits', () => {
  const t = fitTitle('Blackie and Mary go to Canyon Dude Ranch to investigate Tom\'s disappearance — Boston Blackie', 'Blackie and Mary go to Canyon Dude Ranch to investigate Tom\'s disappearance');
  assert.ok(t.length <= 65, t);
  assert.equal(t, 'Blackie and Mary go to Canyon Dude Ranch to investigate Tom\'s…');
});
