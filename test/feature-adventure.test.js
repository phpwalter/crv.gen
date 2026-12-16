import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstSentence, serialsOf } from '../src/build/feature-adventure.js';

test('first sentence skips titles and initials', () => {
  assert.equal(firstSentence('Aboard the steamship Westphalia, archaeologist Dr. Hans Gunther vanishes. Then more.'),
    'Aboard the steamship Westphalia, archaeologist Dr. Hans Gunther vanishes.');
  assert.equal(firstSentence('Captain Bart Friday meets J. B. Smith in St. Louis! Later...'), 'Captain Bart Friday meets J. B. Smith in St. Louis!');
  assert.equal(firstSentence('No ending'), 'No ending');
  assert.equal(firstSentence(''), '');
});

test('serials group parts in order and link to their pages', () => {
  const ep = (id, n, arc, part, synopsis = '') => ({ id, episode_number: n, title: arc, arc_title: arc, arc_part: part, synopsis });
  const s = serialsOf({ slug: 'adventures-by-morse' }, [
    ep(3, 12, 'A Coffin for the Lady', 2), ep(1, 1, 'The City of the Dead', 1, 'It begins. Then.'), ep(2, 11, 'A Coffin for the Lady', 1, 'A coffin. More.'), { id: 9, episode_number: 99, title: 'Stray' },
  ]);
  assert.deepEqual(s.map((x) => x.title), ['The City of the Dead', 'A Coffin for the Lady']);
  assert.equal(s[1].href, '/shows/adventures-by-morse/stories/a-coffin-for-the-lady/');
  assert.deepEqual(s[1].parts.map((p) => p.arc_part), [1, 2]);
  assert.equal(s[1].teaser, 'A coffin.');
  assert.equal(s[1].count, '2 parts');
});
