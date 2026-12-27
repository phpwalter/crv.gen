// Search: /assets/search.json (every show and episode, read by static/js/search.js) and the /search/ page.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { episodeSlug } from '../lib/episode-url.js';
import { withShowCards } from './cards.js';
import { genreTabs } from './genres.js';

/** Compact rows: shows [slug, title, genre name, years, stock label, stock kind]; episodes [show index, title, URL slug, year, 1 = on file]. */
export function searchIndex(shows, episodesOf, genreName = new Map()) {
  const s = shows.map((x) => [x.slug, x.title, genreName.get(x.genre) || '', x.years, x.stock.label, x.stock.kind]);
  const e = shows.flatMap((x, i) => (episodesOf.get(x.slug) || [])
    .filter((ep) => ep.title && ep.title.toLowerCase() !== 'unknown')
    .map((ep) => [i, ep.title, episodeSlug({ number: ep.episode_number, title: ep.title, id: ep.id }), ep.released ? Number(String(ep.released).slice(0, 4)) : 0, ep.on_hand ? 1 : 0]));
  return { s, e };
}

export async function buildSearch({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const shows = (await withShowCards(await db.shows())).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const names = new Map((await db.genres()).map((g) => [g.slug, g.name]));
  const episodes = new Map();
  for (const s of shows) if (s.episodes?.logged) episodes.set(s.slug, await db.showEpisodes(s.slug));
  const index = searchIndex(shows, episodes, names);
  await fs.writeFile(path.join(config.paths.output, 'assets', 'search.json'), JSON.stringify(index), 'utf8');

  await renderPage('pages/search.njk', '/search/', {
    ...baseContext({ section: 'search', images: siteImages, assets, now }),
    genreTabs: await genreTabs(),
    page: {
      title: `Search | ${config.siteName}`,
      description: 'Search the radio shows and episodes in the Classic Radio Vault.',
      canonical: absolute('/search/'),
      ogImage: absolute(siteImages.heroOg),
      noindex: true,
      bodyClass: 'page-search',
    },
  });
  return { shows: index.s.length, episodes: index.e.length };
}
