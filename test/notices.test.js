import { test } from 'node:test';
import assert from 'node:assert/strict';
import { templates } from '../src/render/env.js';
import { assetUrls } from '../src/render/static.js';
import { FOOTER_NAV } from '../src/render/context.js';

const img = { src: '/i.webp', srcset: '/i.webp 1x', width: 10, height: 10 };

test('every footer link has a page, and the pages link only to pages and parts that exist', async () => {
  const assets = await assetUrls();
  const known = ['/', '/shows/', '/shows/?a=1', '/genre/', '/people/', '/curate/', ...FOOTER_NAV.map((l) => l.href)];
  const pages = Object.fromEntries(FOOTER_NAV.map(({ href }) => [href, templates().render(`pages${href.slice(0, -1)}.njk`, {
    look: 'gold', assets, site: { name: 'Site' }, page: {}, images: { logo: img }, footerNav: FOOTER_NAV, social: [], genreTabs: [], jsonld: [],
  })]));
  for (const [href, html] of Object.entries(pages)) {
    assert.equal(html.match(/<h1>/g)?.length, 1, href);
    for (const [, id] of html.matchAll(/aria-labelledby="(.+?)"/g)) assert.ok(html.includes(`<h2 id="${id}">`), `${href} ${id}`);
    for (const [, link, part] of html.slice(html.indexOf('<main')).matchAll(/href="(\/.*?)(?:#(.+?))?"/g)) {
      assert.ok(known.includes(link), `${href} links to ${link}`);
      if (part) assert.ok(pages[link].includes(`id="${part}"`), `${link}#${part}`);
    }
  }
});
