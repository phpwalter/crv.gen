import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstSentence, serialsOf, characterIndexFrom, characterLinker, headerSummary } from '../src/build/feature-adventure.js';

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

test('character index counts each actor, and appearances with no one credited', () => {
  const ch = (played, appearance = 'appears') => ({ character_id: 98, character_name: 'Captain Bart Friday', appearance, played_by: played });
  const ellis = [{ person_id: 1, name: 'David Ellis' }];
  const lewis = [{ person_id: 2, name: 'Elliott Lewis' }];
  const records = new Map([
    [1, { episode_number: 1, title: 'One', characters: [ch(ellis)] }],
    [2, { episode_number: 2, title: 'Two', characters: [ch(ellis)] }],
    [3, { episode_number: 3, title: 'Three', characters: [ch(lewis)] }],
    [4, { episode_number: 4, title: 'Four', characters: [ch(null)] }],
    [5, { episode_number: 5, title: 'Five', characters: [ch(null, 'mentioned')] }],
  ]);
  const [friday] = characterIndexFrom({ records, card: { slug: 'abm' }, show: {}, serials: [], people: [] });
  assert.equal(friday.count, 5);
  assert.deepEqual(friday.playedBy.map((p) => [p.name, p.count]), [['David Ellis', 2], ['Elliott Lewis', 1]]);
  assert.equal(friday.uncredited, 1);   // the mentioned-only episode is not counted
  assert.equal(friday.mentioned, 1);

  const link = characterLinker({ card: { slug: 'abm' }, feature: { layout: 'adventure', sections: { characters: {} } }, chars: [friday, { id: 7, slug: 'ernie', anchor: 'c7' }], main: new Set([98]) });
  assert.equal(link(98, { pageOnly: true }), '/shows/abm/characters/captain-bart-friday/');
  assert.equal(link(7), '/shows/abm/characters/#c7');
  assert.equal(link(7, { pageOnly: true }), null);
});

test('header summary: only the show record (crv.show.summary), never feature.json', () => {
  assert.equal(headerSummary({ summary: ' From the database. ' }, { summary: 'From the file.' }), 'From the database.');
  assert.equal(headerSummary({ summary: null }, { summary: 'From the file.' }), null);
  assert.equal(headerSummary({ summary: '  ' }, {}), null);
  assert.equal(headerSummary(null, null), null);
});

import { featuredPool, mainCharacters as mainChars } from '../src/build/feature-adventure.js';

test('featured pool for a show without serials: titled, surviving episodes in order', () => {
  const pool = featuredPool([
    { episode_number: 6, title: 'Telephone Repairman', survives: true, kind: 'Regular' },
    { episode_number: 2, title: null, survives: null, kind: 'Regular' },
    { episode_number: 5, title: 'The Psychiatrists', survives: true, kind: 'Regular' },
    { episode_number: 9, title: 'Lost One', survives: false, kind: 'Regular' },
  ]);
  assert.deepEqual(pool.map((e) => e.episode_number), [5, 6]);
});

test('main characters: those the database marks main come first, even below the threshold', () => {
  const chars = [
    { name: 'Walk-on', count: 9, serials: [], note: '' },
    { name: 'Cosmo Topper', count: 4, serials: [], isMain: true, note: 'y' },
    { name: 'Marion Kerby', count: 2, serials: [], isMain: true, note: 'x' },
  ];
  const main = mainChars(chars, [], 15);
  assert.deepEqual(main.map((c) => c.name), ['Cosmo Topper', 'Marion Kerby', 'Walk-on']);
  assert.equal(main[1].text, 'x');
});

import { panelGeometry } from '../src/build/feature-adventure.js';

test('panel window: clip polygon in percent, centre, width and the frame angle', () => {
  const g = panelGeometry([[37, 96], [832, 25], [897, 676], [88, 752]], 1974, 797);
  assert.match(g.clip, /^polygon\(1\.874% 12\.045%, 42\.148% 3\.137%, /);
  assert.equal(g.left, '23.48%');
  assert.equal(g.angle, -5.1);
  assert.equal(g.ratio, '798 / 658');
});
