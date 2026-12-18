import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, yearRange, runLine, dateSpan, castGroups, creditLine, recordingLabel, fallbackDescription, paragraphs, characterList, castCharacters, principalCast } from '../src/lib/show-text.js';

test('dates follow their precision', () => {
  assert.equal(formatDate('1944-06-23'), 'June 23, 1944');
  assert.equal(formatDate('1944-06-01', 'month'), 'June 1944');
  assert.equal(formatDate('1944-01-01', 'year'), '1944');
  assert.equal(formatDate(null), '');
});

test('year ranges', () => {
  assert.equal(yearRange('1944-06-23', '1950-10-25'), '1944–1950');
  assert.equal(yearRange('1952-01-01', '1952-12-01'), '1952');
  assert.equal(yearRange('1982-01-01', null), '1982');
  assert.equal(yearRange(null, null), '');
});

test('network run lines', () => {
  assert.equal(
    runLine({ network: 'National Broadcasting Company', start: '1944-06-23', start_precision: 'day', end: '1944-09-15', end_precision: 'day', air_days: ['fri'], frequency: 'weekly', runtime_minutes: 30 }),
    'National Broadcasting Company · June 23 – September 15, 1944 · Fridays · 30 minutes',
  );
  assert.equal(
    runLine({ network: 'Syndicated', start: '1945-04-11', start_precision: 'day', end: '1950-10-25', end_precision: 'day', air_days: null, frequency: null, runtime_minutes: 30 }),
    'Syndicated · April 11, 1945 – October 25, 1950 · 30 minutes',
  );
  assert.equal(dateSpan('1947-01-01', 'year', '1947-06-01', 'month'), '1947 – June 1947');
  assert.equal(dateSpan('1939-09-06', 'day', '1939-09-29', 'day'), 'September 6–29, 1939');
});

test('cast groups: performers, then crew by role; announcers, hosts and narrators are crew', () => {
  const p = (name, code, performer, episodes) => ({ name, role: { code, name: code[0].toUpperCase() + code.slice(1), performer }, episodes });
  const { performers, crew } = castGroups([p('A', 'actor', true, 9), p('W', 'writer', false, 5), p('B', 'narrator', true, 2), p('X', 'writer', false, 1), p('D', 'director', false, 3), p('M', 'music', false, 4), p('N', 'music', false, 1)]);
  assert.deepEqual(performers.map((x) => x.name), ['A']);
  assert.deepEqual(crew.map((g) => [g.heading, g.people.map((x) => x.name)]), [['Writers', ['W', 'X']], ['Narrator', ['B']], ['Director', ['D']], ['Music', ['M', 'N']]]);
});

test('credit lines', () => {
  assert.equal(creditLine({ episodes: 218, years: { first: 1945, last: 1949 } }), '218 episodes · 1945–1949');
  assert.equal(creditLine({ episodes: 1, years: { first: 1944, last: 1944 } }), '1 episode · 1944');
  assert.equal(creditLine({ episodes: 0, years: null }), '');
});

test('recording labels', () => {
  assert.equal(recordingLabel('on hand'), 'In the collection');
  assert.equal(recordingLabel('lost'), 'Lost');
  assert.equal(recordingLabel('unknown'), '');
});

test('fallback description', () => {
  assert.equal(
    fallbackDescription({ title: 'Boston Blackie', first_aired: '1944-06-23', last_aired: '1950-10-25' }, 230),
    'Boston Blackie (1944–1950): 230 episodes logged, cast, characters and broadcast history of the old-time radio show.',
  );
});

test('long descriptions are split into paragraphs; initials and titles are not sentence ends', () => {
  const text = 'One. Two by E. G. Marshall. Three with Dr. Weird. Four. Five. Six. Seven.'.repeat(1) + ' ' + 'x'.repeat(450);
  const out = paragraphs(text, 3, 100);
  assert.equal(out[0], 'One. Two by E. G. Marshall. Three with Dr. Weird.');
  assert.equal(out[1], 'Four. Five. Six.');
  assert.equal(paragraphs('Short text. Two.').length, 1);
  assert.deepEqual(paragraphs('First.\n\nSecond.'), ['First.', 'Second.']);
});

test('character lists are capped', () => {
  assert.equal(characterList(['Boston Blackie']), 'Boston Blackie');
  assert.equal(characterList(['A', 'B', 'C', 'D', 'E']), 'A, B, C and 2 more');
  assert.equal(characterList(null), '');
});

test('castCharacters links names that have a page and counts the rest', () => {
  const pages = new Map([['Captain Bart Friday', '/shows/abm/characters/captain-bart-friday/']]);
  assert.deepEqual(castCharacters(['Captain Bart Friday', 'Ernie Morton'], 3, pages), {
    as: [{ name: 'Captain Bart Friday', href: '/shows/abm/characters/captain-bart-friday/' }, { name: 'Ernie Morton', href: null }],
    asMore: 0,
  });
  assert.equal(castCharacters(['A', 'B', 'C', 'D'], 2).asMore, 2);
  assert.deepEqual(castCharacters(null), { as: [], asMore: 0 });
});

test('principalCast: a serial\'s main cast, otherwise the top six by episodes', () => {
  const p = (name, episodes) => ({ name, episodes });
  const cast = [p('A', 3), p('B', 90), p('C', 40), p('D', 12), p('E', 7), p('F', 1), p('G', 55)];
  assert.deepEqual(principalCast(cast).map((x) => x.name), ['B', 'G', 'C', 'D', 'E', 'A']);
  assert.deepEqual(principalCast(cast, { mainPlayers: new Set(['C', 'A']) }).map((x) => x.name), ['C', 'A']);
  assert.deepEqual(principalCast(cast, { mainPlayers: new Set(['Nobody']) }).length, 6);   // no match: top six
  assert.deepEqual(principalCast(cast, { mainPlayers: new Set() }).length, 6);
});

import { staffGroups, staffLine } from '../src/lib/show-text.js';

test('writers and crew: one entry per person, writers apart from crew, busiest first', () => {
  const r = (id, name, role, ep, performer = false) => ({ id, name, role: { code: role.toLowerCase(), name: role, performer }, episodes: ep, years: { first: 1945, last: 1946 + id } });
  const { writers, crew } = staffGroups([
    r(1, 'Dir Prod', 'Director', 120), r(1, 'Dir Prod', 'Producer', 80), r(2, 'Wri', 'Writer', 40),
    r(3, 'Ad', 'Adapted by', 50), r(4, 'Auth', 'Original Author', 3), r(5, 'Ann', 'Announcer', 90, true), r(6, 'Act', 'Actor', 99, true),
  ]);
  assert.deepEqual(writers.map((p) => p.name), ['Ad', 'Wri', 'Auth']);
  assert.deepEqual(crew.map((p) => p.name), ['Dir Prod', 'Ann']);
  assert.equal(crew[0].role.name, 'Director, Producer');
  assert.equal(crew[0].episodes, 120);
  assert.equal(staffLine(crew[0]), '120 episodes as Director, 80 as Producer · 1945–1947');
  assert.equal(staffLine(writers[1]), '40 episodes · 1945–1948');
});
