import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainText, safeInlineHtml, lifeYears, lifeLine, creditsByShow, showCreditLine, creditTotals, isBarePerson, roleTotals, personDescription, outsideLinks, aliasLines, indexLetter, foldSerials } from '../src/lib/person-text.js';

test('life years and line', () => {
  assert.equal(lifeYears('1916-03-16', '2004-03-02'), '1916–2004');
  assert.equal(lifeYears('1916-03-16', null), 'born 1916');
  assert.equal(lifeYears(null, null), '');
  assert.equal(lifeLine({ born: '1916-03-16', born_precision: 'day', died: '2004-01-01', died_precision: 'year' }), 'Born March 16, 1916 · Died 2004');
});

const person = {
  show_credits: [{ show_slug: 'i-love-a-mystery', show: 'I Love a Mystery', role: 'Actor', start: '1939-01-16', end: '1944-12-29' }],
  episode_credits: [
    { episode_id: 2, show_slug: 'cbs-radio-mystery-theater', show: 'CBS Radio Mystery Theater', number: 45, title: 'The Horse', released: '1974-02-24', released_precision: 'day', role: 'Actor', is_performer: true, characters: ['Crissie'] },
    { episode_id: 1, show_slug: 'cbs-radio-mystery-theater', show: 'CBS Radio Mystery Theater', number: 3, title: 'unknown', released: '1974-01-08', released_precision: 'day', role: 'Actor', is_performer: true, characters: null },
    { episode_id: 9, show_slug: 'i-love-a-mystery', show: 'I Love a Mystery', number: 7, title: 'Temple', released: '1940-05-01', released_precision: 'month', role: 'Actor', is_performer: true, characters: ['Sunny'] },
  ],
};

test('credits grouped by show, oldest show first, episodes by date', () => {
  const g = creditsByShow(person);
  assert.deepEqual(g.map((x) => [x.slug, x.first, x.last, x.episodes.length]), [
    ['i-love-a-mystery', 1939, 1944, 1],
    ['cbs-radio-mystery-theater', 1974, 1974, 2],
  ]);
  assert.deepEqual(g[1].episodes.map((e) => [e.number, e.title, e.date]), [[3, null, 'January 8, 1974'], [45, 'The Horse', 'February 24, 1974']]);
  assert.equal(g[0].episodes[0].date, 'May 1940');
  assert.equal(showCreditLine(g[1]), 'Actor · 2 episodes · 1974');
});

test('totals and description', () => {
  const g = creditsByShow(person);
  const t = creditTotals(g);
  assert.deepEqual(t, { roles: ['Actor'], episodes: 3, shows: 2, first: 1939, last: 1974 });
  assert.equal(personDescription('Mercedes McCambridge', g, t),
    'Mercedes McCambridge: actor in 3 episodes of I Love a Mystery and CBS Radio Mystery Theater (1939–1974). Old-time radio credits, characters and episodes.');
  assert.match(personDescription('Nobody', [], creditTotals([])), /^Nobody in the Classic Radio Vault/);
});

test('outside links skip photo sources', () => {
  assert.deepEqual(outsideLinks([
    { source: 'photo_link', url: 'http://x.example/a.jpg' },
    { source: 'web_page', url: 'https://www.otrr.org/page' },
    { source: 'web_page', url: 'not a url' },
  ]), [{ url: 'https://www.otrr.org/page', label: 'Web page', host: 'otrr.org' }]);
});

test('index letters', () => {
  assert.equal(indexLetter('Morris, Chester'), 'M');
  assert.equal(indexLetter('Émile, Zola'), 'E');
  assert.equal(indexLetter('1st Voice'), '#');
  assert.equal(indexLetter(''), '#');
});

test('serial parts fold into one row', () => {
  const ep = (number, title, sortDate, characters = ['Jack']) => ({ number, title, sortDate, precision: 'day', date: sortDate, role: 'Actor', characters });
  const rows = foldSerials([
    ep(166, 'Yolo County', '1939-09-06'), ep(167, 'Yolo County', '1939-09-07'), ep(168, 'Yolo County', '1939-09-08'),
    ep(171, 'Eight Kinds of Murder', '1941-05-12', ['Sarin', 'Ann']),
    ep(172, 'Eight Kinds of Murder', '1941-05-13', ['Ann', 'Sarin']),
    ep(173, null, '1941-05-19'), ep(174, null, '1941-05-26'),
  ]);
  assert.deepEqual(rows[0].ref, { number: 166, title: 'Yolo County', id: undefined }, 'a folded row links to its first part');
  assert.deepEqual(rows.map((r) => [r.title, r.parts, r.number, r.date]), [
    ['Yolo County', 3, '166–168', 'September 6–8, 1939'],
    ['Eight Kinds of Murder', 2, '171–172', 'May 12–13, 1941'],
    [null, 1, 173, '1941-05-19'],
    [null, 1, 174, '1941-05-26'],
  ]);
});

test('biography HTML: plain for descriptions, only emphasis kept for display', () => {
  const bio = 'Starred in X-1 (like <em>A Logic Named Joe</em>).<br>See <a href="javascript:alert(1)">this</a> & <script>x</script><P>Next.';
  assert.equal(plainText(bio), 'Starred in X-1 (like A Logic Named Joe).\n\nSee this & x\n\nNext.');
  assert.equal(safeInlineHtml(bio), 'Starred in X-1 (like <em>A Logic Named Joe</em>).\n\nSee this &amp; x\n\nNext.');
  assert.equal(safeInlineHtml('<i>a</i> <b onclick="x">b</b> 1 < 2'), '<em>a</em> <strong>b</strong> 1 &lt; 2');
});

test('outsideLinks: IMDb first, Wikidata labelled, photo links left out', () => {
  const out = outsideLinks([
    { source: 'web_page', url: 'https://example.com/bio' },
    { source: 'wikidata', url: 'https://www.wikidata.org/wiki/Q11880745' },
    { source: 'photo_link', url: 'https://example.com/p.jpg' },
    { source: 'imdb', url: 'https://www.imdb.com/name/nm0469608/' },
  ]);
  assert.deepEqual(out.map((l) => l.label), ['IMDb', 'Wikidata', 'Web page']);
  assert.equal(out[0].host, 'imdb.com');
});

test('foldSerials folds only serial parts', () => {
  const ep = (id, number, date) => ({ id, number, title: 'The Vanishing Lady', role: 'Actor', characters: ['Bruce Stanley'], date, sortDate: date, precision: 'day' });
  const eps = [ep(419, 30, '1948-02-01'), ep(420, 31, '1948-02-07')];
  assert.equal(foldSerials(eps).length, 1);                                        // the old rule: same title folds
  assert.equal(foldSerials(eps, { foldable: () => false }).length, 2);             // single episodes stay apart
  assert.equal(foldSerials(eps, { foldable: () => true })[0].number, '30–31');
});

test('two credits on one episode make one row with both credits, ordered by role', () => {
  const ep = (role, is_performer = false, characters = null) => ({ episode_id: 5, show_slug: 'rocky-jordan', show: 'Rocky Jordan', number: 1, title: 'The Bartered Bridegroom', released: '1948-10-31', released_precision: 'day', role, is_performer, characters });
  const g = creditsByShow({ episode_credits: [ep('Producer'), ep('Director'), ep('Actor', true, ['Sam'])] });
  assert.equal(g[0].episodes.length, 1);
  assert.deepEqual(g[0].episodes[0].credits.map((c) => c.role), ['Actor', 'Director', 'Producer']);
  assert.deepEqual(g[0].episodes[0].characters, ['Sam']);
  assert.deepEqual(g[0].roles, ['Actor', 'Director', 'Producer']);
  assert.equal(showCreditLine(g[0]), 'Actor, Director, Producer · 1 episode · 1948');
  assert.equal(creditTotals(g).episodes, 1);
  assert.equal(g[0].rows.length, 1);
});

test('aliasLines puts birth names on their own line', () => {
  const r = aliasLines([{ name: 'Betty Joan Perske', type: 'Birth name' }, { name: 'Bogie', type: 'Nickname' }, { name: 'Humphrey Bogart', type: 'Stage name' }]);
  assert.deepEqual(r.bornAs, ['Betty Joan Perske']);
  assert.deepEqual(r.creditedAs, ['Bogie', 'Humphrey Bogart']);
  assert.deepEqual(aliasLines(null), { bornAs: [], creditedAs: [] });
});

test('creditsByShow splits a show into one list per credit type; roleTotals gives one summary row each', () => {
  const ep = (id, n, role, extra = {}) => ({ show_slug: 'bold-venture', show: 'Bold Venture', episode_id: id, number: n, title: `T${n}`, released: '1951-0' + (n % 9 + 1) + '-01', role, ...extra });
  const person = { episode_credits: [ep(1, 1, 'Writer'), ep(2, 2, 'Writer'), ep(3, 43, 'Writer'), ep(3, 43, 'Actor', { characters: ['Joe'] })] };
  const [g] = creditsByShow(person);
  assert.deepEqual(g.byRole.map((r) => [r.role, r.episodes.length]), [['Actor', 1], ['Writer', 3]]);
  const actor = g.byRole[0].episodes[0];
  assert.deepEqual(actor.credits.map((c) => c.role), ['Actor']);
  assert.deepEqual(actor.characters, ['Joe']);
  assert.equal(showCreditLine(g.byRole[0]), 'Actor · 1 episode · 1951');
  const t = roleTotals([g]);
  assert.deepEqual(t.map((x) => [x.role, x.shows, x.episodes]), [['Actor', 1, 1], ['Writer', 1, 3]]);
});

test('a person with only a credit or two and nothing else is kept out of search', () => {
  assert.equal(isBarePerson({}, { shows: 1, episodes: 1 }), true);
  assert.equal(isBarePerson({ bio: '' , source_works: [] }, { shows: 0, episodes: 0 }), true);
  assert.equal(isBarePerson({ bio: 'Born in Ohio.' }, { shows: 1, episodes: 1 }), false);
  assert.equal(isBarePerson({ source_works: [{ title: 'Dracula' }] }, { shows: 0, episodes: 0 }), false);
  assert.equal(isBarePerson({}, { shows: 1, episodes: 3 }), false);
  assert.equal(isBarePerson({}, { shows: 3, episodes: 0 }), false);
});
