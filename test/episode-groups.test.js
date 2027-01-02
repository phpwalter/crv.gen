import { test } from 'node:test';
import assert from 'node:assert/strict';
import { episodeGroups, serialRuns, hasSerials } from '../src/lib/episode-groups.js';

const ep = (id, n, title, arc, part) => ({ id, episode_number: n, title, arc_title: arc, arc_part: part });
const href = (e) => `/e/${e.id}/`;
// Two serials, a stand-alone episode, then a remake of the first serial (title note differs).
const all = [
  ep(1, 1, 'Blood on the Cat', 'Blood on the Cat', 1), ep(2, 2, 'The Cat Strikes', 'Blood on the Cat', 2),
  ep(3, 3, 'Stray', null, null),
  ep(4, 4, 'Temple of Vampires', 'Temple of Vampires', 1), ep(5, 5, 'Temple of Vampires', 'Temple of Vampires', 2), ep(6, 6, 'Temple of Vampires', 'Temple of Vampires', 3),
  ep(7, 7, 'Blood on the Cat', 'Blood on the Cat (Mutual, 1951)', 1),
];

test('a show list: serials with their parts, stand-alone episodes on their own, remakes apart', () => {
  const g = episodeGroups(all, { hrefOf: href, serialHref: (t) => (t === 'Temple of Vampires' ? '/s/tov/' : null) });
  assert.deepEqual(g.map((x) => [x.kind, x.title, x.count]), [
    ['serial', 'Blood on the Cat', '2 episodes'], ['single', 'Stray', undefined],
    ['serial', 'Temple of Vampires', '3 episodes'], ['serial', 'Blood on the Cat (Mutual, 1951)', '1 episode'],
  ]);
  assert.equal(g[0].episodes[0].chapter, null);             // repeats the serial's title
  assert.equal(g[0].episodes[1].chapter, 'The Cat Strikes'); // a chapter title of its own
  assert.equal(g[2].href, '/s/tov/');
  assert.equal(g[1].href, '/e/3/');
  assert.equal(g[0].collapsed, false);
});

test('a subset counts against the whole serial, and long lists collapse', () => {
  const g = episodeGroups([all[4]], { all, hrefOf: href });
  assert.equal(g[0].count, '1 of 3 episodes');
  assert.equal(g[0].episodes[0].label, 'Episode 2');
  assert.equal(episodeGroups(all, { hrefOf: href, collapseOver: 3 })[0].collapsed, true);
});

test('runs and the serial check', () => {
  assert.equal(serialRuns(all).get(6).total, 3);
  assert.notEqual(serialRuns(all).get(1).run, serialRuns(all).get(7).run);
  assert.equal(hasSerials(all), true);
  assert.equal(hasSerials([ep(9, 1, 'X', null, null)]), false);
});

test('single episodes carry their number, and a date when asked', () => {
  const single = all.find((e) => !serialRuns(all).get(e.id));
  const [g] = episodeGroups([single], { all, hrefOf: href, dateOf: () => 'February 1, 1948' });
  assert.equal(g.kind, 'single');
  assert.equal(g.number, single.episode_number);
  assert.equal(g.date, 'February 1, 1948');
  assert.equal(episodeGroups([single], { all, hrefOf: href })[0].date, null);   // no date unless asked
});

import { mostlySerial } from '../src/lib/episode-groups.js';

test('mostlySerial: half or more serial parts', () => {
  const s = { arc_title: 'X', arc_part: 1 };
  assert.equal(mostlySerial([s, s, {}]), true);
  assert.equal(mostlySerial([s, {}, {}]), false);
  assert.equal(mostlySerial([]), false);
});
