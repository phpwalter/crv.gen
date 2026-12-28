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
