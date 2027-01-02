import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serialTitles } from '../src/lib/episode-title.js';

const ep = (id, n, title, arcTitle, part, released, of) => ({
  id, episode_number: n, title, released,
  ...(of !== undefined ? { arc: { title: arcTitle, part, parts_planned: of } } : { arc_title: arcTitle, arc_part: part }),
});

test('serial parts get "Part N"', () => {
  const s = serialTitles([ep(1, 1, 'The Case of the Roxy Mob', 'The Case of the Roxy Mob', 1, '1939-01-16'), ep(2, 2, 'The Case of the Roxy Mob', 'The Case of the Roxy Mob', 2, '1939-01-17')]);
  assert.equal(s({ id: 1 }), 'The Case of the Roxy Mob, Episode 1');
  assert.equal(s({ id: 2 }), 'The Case of the Roxy Mob, Episode 2');
});

test('a serial run more than once carries the year of each run', () => {
  const s = serialTitles([
    ep(10, 433, 'Blood on the Cat', 'Blood on the Cat', 1, '1943-04-12'),
    ep(11, 434, 'Blood on the Cat', 'Blood on the Cat', 2, '1943-04-13'),
    ep(20, 1371, 'Blood on the Cat', 'Blood on the Cat', 1, '1951-09-24'),
    ep(21, 1372, 'Blood on the Cat', 'Blood on the Cat', 2, '1951-09-25'),
  ]);
  assert.equal(s({ id: 11 }), 'Blood on the Cat (1943), Episode 2');
  assert.equal(s({ id: 21 }), 'Blood on the Cat (1951), Episode 2');
});

test('runs that cross a new year keep the year they started', () => {
  const s = serialTitles([
    ep(1, 518, 'Murder Is the Word for It', 'Murder Is the Word for It', 1, '1943-08-09'),
    ep(2, 1431, 'Murder Is the Word for It', 'Murder Is the Word for It', 1, '1951-12-17'),
    ep(3, 1432, 'Murder Is the Word for It', 'Murder Is the Word for It', 2, '1952-01-02'),
  ]);
  assert.equal(s({ id: 3 }), 'Murder Is the Word for It (1951), Episode 2');
});

test('chapter titles stay; repeats of the serial name get the part', () => {
  const s = serialTitles([
    ep(1, 40, 'Land of the Living Dead', 'The Land of the Living Dead', 1, '1944-01-01'),
    ep(2, 41, 'The Land of the Living Dead', 'The Land of the Living Dead', 2, '1944-01-08'),
    ep(3, 42, 'The Green-Eyed Murderess Again', 'The Land of the Living Dead', 3, '1944-01-15'),
  ]);
  assert.equal(s({ id: 1 }), 'Land of the Living Dead, Episode 1');
  assert.equal(s({ id: 2 }), 'The Land of the Living Dead, Episode 2');
  assert.equal(s({ id: 3 }), null);
});

test('untitled parts take the serial name; full records work too', () => {
  const s = serialTitles([ep(1, 5, null, 'Yolo County', 1, '1939-09-06', 3), { episode_id: 2, episode_number: 6, title: 'Unknown', arc: { title: 'Yolo County', part: 2, parts_planned: 3 } }]);
  assert.equal(s({ id: 1 }), 'Yolo County, Episode 1');
  assert.equal(s({ episode_id: 2 }), 'Yolo County, Episode 2');
});

test('non-serial episodes and one-part arcs are left alone', () => {
  const s = serialTitles([{ id: 1, episode_number: 1, title: 'The Horse' }, ep(2, 2, 'Solo', 'Solo', 1, '1950-01-01')]);
  assert.equal(s({ id: 1 }), null);
  assert.equal(s({ id: 2 }), null);
  assert.equal(s(null), null);
});

test('a run note on the serial name ("(Mutual, 1951)") still matches the episode title', () => {
  const s = serialTitles([
    ep(10, 433, 'Blood on the Cat', 'Blood on the Cat', 1, '1943-04-12'),
    ep(11, 434, 'Blood on the Cat', 'Blood on the Cat', 2, '1943-04-13'),
    ep(20, 1371, 'Blood on the Cat', 'Blood on the Cat (Mutual, 1951)', 1, '1951-09-24'),
    ep(30, 1500, null, 'Blood on the Cat (Mutual, 1951)', 2, '1951-09-25'),
  ]);
  assert.equal(s({ id: 10 }), 'Blood on the Cat (1943), Episode 1');
  assert.equal(s({ id: 20 }), 'Blood on the Cat (1951), Episode 1');
  assert.equal(s({ id: 30 }), 'Blood on the Cat (1951), Episode 2');
});
