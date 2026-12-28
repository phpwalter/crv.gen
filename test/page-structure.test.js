import { test } from 'node:test';
import assert from 'node:assert/strict';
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
