import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { templates } from '../src/render/env.js';
import { assetUrls } from '../src/render/static.js';
import { showLook } from '../src/lib/show-look.js';
import { isoDate } from '../src/lib/show-text.js';
import { stock } from '../src/lib/stock.js';

const img = { src: '/i.webp', srcset: '/i.webp 1x', sizes: '1px', width: 10, height: 10 };
const person = { slug: 'a-b', name: 'A B', as: [{ name: 'Hero' }], role: { code: 'actor' }, line: '3 episodes', thumb: img };
const staff = { featured: [], full: { href: '/x/', count: 0 } };
const show = (over) => ({
  slug: 'x', title: 'X', lead: 'A show.', banner: null, scene: img, years: '1947–1954', stock: stock({ logged: 9, streams: 4 }),
  facts: [{ label: 'Plays', value: '1' }], paragraphs: ['Text.'], alternateTitles: [], runs: ['NBC'], sources: [{ source: 'S' }], ...over,
});
const context = (look, assets) => ({
  look, assets, site: {}, page: {}, images: { logo: img, curator: img }, footerNav: [], social: [], jsonld: [], linked: { people: true },
  genreTabs: [], genre: { slug: 'adventure', name: 'Adventure' }, show: show(), listen: { href: '/play/' }, allEpisodes: { href: '/x/', count: '9' },
  episodes: [{}], episodesPreview: [{ href: '/e/', title: 'One', listen: true, date: 'May 1946', datetime: '1946-05', status: 'In the collection', plays: '40' }],
  mostPlayed: [], mainChars: null, cast: { featured: [person], full: staff.full, writers: staff, crew: staff }, related: [{ ...show(), img, alt: 'X' }],
});
const page = (look, assets) => templates().render('pages/show.njk', context(look, assets));
const episode = (look, assets, player) => templates().render('pages/episode.njk', {
  ...context(look, assets), genre: 'adventure', show: { slug: 'x', title: 'X', img, alt: 'X' },
  episode: {
    label: 'One', number: 1, art: { ...img, alt: 'A door' }, arc: { part: 1, of: 2, title: 'Doors' }, player, off: player ? null : 'Not available to play yet',
    facts: [{ label: 'First aired', value: 'May 1946', datetime: '1946-05', notes: [] }], synopsis: ['Text.'], alternateTitles: [], genres: [],
    cast: [], crew: [{ name: 'A B', slug: 'a-b', role: 'Writer' }], characters: [], adaptations: [], remakes: [], otherProductions: [],
    airings: [{ date: 'May 4, 1946', datetime: '1946-05-04', type: 'original' }], sources: [], prev: null, next: { href: '/e/', label: 'Two', number: 2 },
  },
});
const body = (html) => html.slice(html.indexOf('<body'));

test('a look changes the style sheets of a show page and nothing in its body', async () => {
  const assets = await assetUrls();
  const looks = Object.keys(assets.looks);
  const [first, ...rest] = looks.map((look) => page(look, assets));
  for (const html of rest) assert.equal(body(html), body(first));
  assert.ok(!/ style=/.test(body(first)), 'no style attribute');
  assert.ok(!new RegExp(`\\b(${looks.join('|')})\\b`).test(body(first)), 'no look is named in the body');
  assert.match(first, /<time datetime="1946-05">May 1946<\/time>/);
  assert.match(first, /<li data-audio="play">/);
});

test('a look changes nothing in the body of an episode page, with or without a player', async () => {
  const assets = await assetUrls();
  const looks = Object.keys(assets.looks);
  for (const player of [null, { episodeId: 7, apiUrl: '/api', key: 'k' }]) {
    const [first, ...rest] = looks.map((look) => episode(look, assets, player));
    for (const html of rest) assert.equal(body(html), body(first));
    assert.ok(!/ style=/.test(body(first)), 'no style attribute');
    assert.ok(!new RegExp(`\\b(${looks.join('|')})\\b`).test(body(first)), 'no look is named in the body');
    assert.match(first, /<time datetime="1946-05-04">May 4, 1946<\/time>/);
    assert.equal(first.includes('data-episode="7"'), Boolean(player));
    assert.equal(first.includes('js/player.js'), Boolean(player));
  }
});

test('a look changes nothing in the body of a person page or the list of people', async () => {
  const assets = await assetUrls();
  const looks = Object.keys(assets.looks);
  const row = { number: 3, title: 'One', parts: 1, date: 'May 1946', datetime: '1946-05', href: '/e/', credits: [{ role: 'Actor', characters: ['Hero'] }] };
  const parts = [{ kind: 'serial', title: 'Doors', count: '2 parts', episodes: [{ label: 'Part 1', href: '/e/' }] }, { kind: 'single', title: 'Two', number: 2, date: '1946', href: '/e/' }];
  const pages = {
    'pages/person.njk': {
      person: { name: 'A B', portrait: { ...img, placeholder: true }, facts: [{ role: 'Actor', shows: '1 show', episodes: '1 episode', years: '1946' }], bornAs: ['C B'], aliases: [], bio: ['Text.'], links: [], works: [], sources: [] },
      groups: [{ slug: 'x', title: 'X', card: null, lists: [{ role: 'Actor', detail: '1 episode', episodes: [{}], rows: [row] }, { role: 'Writer', detail: '2 episodes', episodes: [{}], rows: [], serialGroups: parts }] }],
    },
    'pages/person-list.njk': { intro: 'Text.', groups: [{ letter: 'B', people: [{ slug: 'a-b', sortName: 'B, A' }] }] },
  };
  for (const [template, extra] of Object.entries(pages)) {
    const [first, ...rest] = looks.map((look) => templates().render(template, { ...context(look, assets), ...extra }));
    for (const html of rest) assert.equal(body(html), body(first));
    assert.ok(!/ style=/.test(body(first)), 'no style attribute');
    assert.ok(!new RegExp(`\\b(${looks.join('|')})\\b`).test(body(first)), 'no look is named in the body');
  }
  const html = templates().render('pages/person.njk', { ...context('gold', assets), ...pages['pages/person.njk'] });
  assert.match(html, /<time datetime="1946-05">May 1946<\/time>/);
  assert.match(html, /<h5>Doors <small>2 parts<\/small><\/h5>/);
});

test('a look changes nothing in the body of the cast and character pages', async () => {
  const assets = await assetUrls();
  const looks = Object.keys(assets.looks);
  const main = { show: { slug: 'x', title: 'X', href: '/shows/x/', genre: 'comedy' }, linked: { people: true } };
  const hero = { name: 'Hero', anchor: 'c1', text: 'Text.', playedBy: [{ name: 'A B', href: '/people/a-b/', count: 2 }], portrait: { small: img, large: img, credit: 'Artwork' }, episodes: [{ number: 1, title: 'One', href: '/e/', mentioned: true }] };
  const pages = {
    'pages/show-cast.njk': { list: { kind: 'cast', title: 'Cast', heading: 'Full cast', count: '1 performer' }, cast: [person] },
    'pages/show-characters.njk': { characters: [hero], total: 1 },
    'pages/show-character.njk': { character: hero, charactersHref: '/shows/x/characters/' },
  };
  for (const [template, extra] of Object.entries(pages)) {
    const [first, ...rest] = looks.map((look) => templates().render(template, { ...context(look, assets), ...main, ...extra }));
    for (const html of rest) assert.equal(body(html), body(first));
    assert.ok(!/ style=/.test(body(first)), 'no style attribute');
    assert.ok(!new RegExp(`\\b(${looks.join('|')})\\b`).test(body(first)), 'no look is named in the body');
    if (template === 'pages/show-characters.njk') assert.match(first, /<li id="c1">/);
    if (template === 'pages/show-character.njk') assert.match(first, /Portrait: Artwork/);
  }
});

/** The page in the gold look, after checking that every other look has the same body. */
async function sameInEveryLook(template, extra) {
  const assets = await assetUrls();
  const looks = Object.keys(assets.looks);
  const [first, ...rest] = ['gold', ...looks.filter((l) => l !== 'gold')].map((look) => templates().render(template, { ...context(look, assets), ...extra }));
  for (const html of rest) assert.equal(body(html), body(first));
  assert.ok(!/ style=/.test(body(first)), 'no style attribute');
  assert.ok(!new RegExp(`\\b(${looks.join('|')})\\b`).test(body(first).replace(/ src="[^"]*"/g, '')), 'no look is named in the body');
  return first;
}
const listed = { slug: 'x', title: 'X', letter: 'X', genre: 'comedy', years: '1946', firstYear: 1946, img: null, scene: img, alt: 'Cover', stock: { count: 1, total: 2, pct: 50, label: '1 of 2 in collection' } };

test('a look changes nothing in the body of the show list', async () => {
  const html = await sameInEveryLook('pages/show-list.njk', { shows: [listed, { ...listed, slug: 'y', img }], letters: [{ id: 'l-X', label: 'X' }], genres: [{ slug: 'comedy', name: 'Comedy' }] });
  assert.match(html, /<li id="l-X"><h2>X<\/h2><\/li>/);
  assert.match(html, /<li data-genre="comedy" data-recordings="1" data-year="1946"><a href="\/shows\/x\/" data-art="none">/);
  assert.match(html, /<a href="\/shows\/y\/">/);
});

test('a look changes nothing in the body of a list of episodes', async () => {
  const episodes = [{ number: 1, title: 'One', href: '/e/', status: '' }, { number: 2, title: 'Two', href: '/f/', status: '' }];
  const html = await sameInEveryLook('pages/show-episodes.njk', { show: { slug: 'x', title: 'X', stock: { count: 1 } }, episodes });
  assert.match(html, /data-page="episodes" data-show="x"/);
  assert.match(html, /Recordings 1<\/button>/);
});

test('a look changes nothing in the body of the genre pages', async () => {
  const genre = { slug: 'comedy', name: 'Comedy', summary: '1 show', intro: 'Text.', scene: img, shows: 1, inCollection: 1 };
  assert.match(await sameInEveryLook('pages/genre.njk', { genre, shows: [listed] }), /<cite data-lettering="\d+">X<\/cite> <small>1946<\/small>/);
  assert.match(await sameInEveryLook('pages/genre.njk', { genre, shows: [] }), /are being added/);
  assert.match(await sameInEveryLook('pages/genre-list.njk', { intro: 'Text.', genres: [genre] }), /1 show<span>, 1 in the collection<\/span>/);
});

test('a look changes nothing in the body of the home page', async () => {
  const home = { showCount: 2, collectionCount: 1, genreCount: 1, peopleCount: 1200, shows: [{ ...listed, img }], genres: [{ slug: 'comedy', name: 'Comedy', shows: 2, scene: img }], voices: [{ slug: 'a-b', name: 'A B', shows: 2, portrait: img }], letters: [{ id: 'l-X', label: 'X' }] };
  const html = await sameInEveryLook('pages/home.njk', { home });
  assert.match(html, /See all 1,200/);
  assert.match(html, /<a href="\/shows\/#l-X">X<\/a>/);
});

test('a look changes nothing in the body of the search page', async () => {
  assert.match(await sameInEveryLook('pages/search.njk', {}), /<div id="results" aria-live="polite">/);
});

test('a look changes nothing in the body of the curator form', async () => {
  const html = await sameInEveryLook('pages/curate.njk', { apiUrl: '/v1', images: { curator: img }, shows: [{ slug: 'x', title: 'X' }] });
  assert.match(html, /<p class="trap" aria-hidden="true">/);
  assert.match(html, /<option value="X" data-slug="x">/);
});

test('a look changes nothing in the body of the privacy policy and cookie notice', async () => {
  assert.match(await sameInEveryLook('pages/cookies.njk', {}), /<h1>Cookie Notice<\/h1>/);
  assert.match(await sameInEveryLook('pages/privacy.njk', {}), /<h1>Privacy Policy<\/h1>/);
});

test('the layouts load fonts from the site only, and every font file is there', async () => {
  const assets = await assetUrls();
  for (const layout of ['page', 'deco']) {
    const html = templates().render(`layouts/${layout}.njk`, { ...context('comic', assets), jsonld: [] });
    assert.ok(html.includes(`href="${assets.fontFaces}"`), layout);
    assert.ok(!/<link[^>]+href="https?:/.test(html.replace(/<link rel="canonical"[^>]*>/, '')), layout);
  }
  const css = await fs.readFile(new URL('../../crv.fe/static/css/fonts.css', import.meta.url), 'utf8');
  for (const [, file] of css.matchAll(/url\("\.\.\/fonts\/(.+?)"\)/g)) await fs.access(new URL(`../../crv.fe/static/fonts/${file}`, import.meta.url));
});

test('every genre has a look with style sheets', async () => {
  const { looks } = await assetUrls();
  for (const genre of ['adventure', 'children', 'detective', 'mystery', 'horror', 'comedy', 'variety', 'science-fiction', 'westerns', 'soaps', null]) {
    assert.ok(looks[showLook({ slug: 'x', genre })]?.length, String(genre));
  }
});

test('a machine-readable date is only as exact as the date on file', () => {
  assert.equal(isoDate('1946-04-11'), '1946-04-11');
  assert.equal(isoDate('1946-04-11T00:00:00Z', 'month'), '1946-04');
  assert.equal(isoDate('1946-01-01', 'year'), '1946');
  assert.equal(isoDate(null), '');
});
