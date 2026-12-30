// Genre pages: /genre/ (all genres) and /genre/<slug>/ (one genre and its shows). Also the genre tabs on every page.
import { config } from '../config.js';
import { data } from '../data/index.js';
import { genreBanner, genreScene } from '../images/cards.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { withShowCards, withGenreCards, years } from './cards.js';
import { countLine, genreKind } from '../lib/stock.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd, collectionLd } from '../seo/jsonld.js';

/** Genres with shows, the largest first and "Other" last: [{ slug, name, scene, shows, inCollection, line }]. */
export async function genreTiles() {
  const db = await data();
  const shows = await db.shows();
  const out = [];
  for (const g of await db.genres()) {
    const own = shows.filter((s) => s.genre === g.slug);
    if (!own.length) continue;
    const inCollection = own.filter((s) => s.episodes?.on_hand > 0).length;
    out.push({ ...g, shows: own.length, inCollection, line: countLine(own.length, inCollection), scene: await genreScene(g.slug) });
  }
  return out.sort((a, b) => (a.slug === 'other') - (b.slug === 'other') || b.shows - a.shows || a.name.localeCompare(b.name));
}

/** The top menu: genres from A to Z, then "All" for every show. "Other" is not offered. */
export function menuTabs(genres, current = null) {
  const own = genres.filter((g) => g.slug !== 'other').sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({ name: g.name, href: `/genre/${g.slug}/`, current: g.slug === current }));
  return [...own, { name: 'All', href: '/shows/', current: current === 'all' }];
}

/** The tabs under the header; `current` is the genre of the page, or 'all' on the list of every show. */
export async function genreTabs(current = null) {
  return menuTabs(await genreTiles(), current);
}

// "1930–1962" across a list of shows; '' when there are none.
function yearSpan(shows) {
  const all = shows.flatMap((s) => [s.firstYear, s.lastYear]).filter(Boolean);
  if (!all.length) return '';
  return years(Math.min(...all), Math.max(...all));
}

export async function buildGenrePages({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const genres = await withGenreCards(await db.genres());
  const allShows = await db.shows();
  const pages = [];

  for (const genre of genres) {
    const shows = (await withShowCards(allShows.filter((s) => s.genre === genre.slug)))
      .sort((a, b) => (a.stock.kind === 'none') - (b.stock.kind === 'none') || a.sortKey.localeCompare(b.sortKey));
    const banner = await genreBanner(genre);
    const urlPath = `/genre/${genre.slug}/`;
    const span = yearSpan(shows);
    const summary = shows.length ? countLine(shows.length, shows.filter((s) => s.stock.kind !== 'none').length, genreKind(genre)) : '';
    const crumbs = [{ label: 'Home', href: '/' }, { label: 'Genres', href: '/genre/' }, { label: genre.name }];

    const context = {
      ...baseContext({ section: 'genres', images: siteImages, assets, now }),
      look: 'gold',
      genreTabs: await genreTabs(genre.slug),
      page: {
        title: fitTitle(
          ...(span ? [`${genre.name} Radio Shows (${span}) | ${config.siteName}`] : []),
          `${genre.name} Radio Shows | ${config.siteName}`,
          `${genre.name} Radio Shows`,
        ),
        description: fitDescription(genre.intro || `${genre.name} radio shows from the golden age of radio.`),
        canonical: absolute(urlPath),
        ogImage: absolute(banner ? banner.og : siteImages.heroOg),
        noindex: shows.length === 0,                 // no thin, empty pages in search results
      },
      breadcrumb: crumbs,
      genre: { ...genre, scene: await genreScene(genre.slug), summary },
      shows,
      jsonld: [
        breadcrumbLd(crumbs),
        collectionLd({
          name: `${genre.name} radio shows`,
          description: genre.intro || '',
          url: absolute(urlPath),
          items: shows.map((s) => ({ url: `/shows/${s.slug}/`, name: s.title })),
        }),
      ],
    };
    await renderPage('pages/genre.njk', urlPath, context);
    pages.push({
      path: urlPath,
      noindex: shows.length === 0,
      images: banner ? [absolute(banner.src)] : [],
    });
  }
  return pages;
}

export async function buildGenreIndex({ siteImages, assets, now = new Date() }) {
  const genres = await genreTiles();
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Genres' }];
  const intro = 'Mystery, comedy, westerns, science fiction and more: browse the collection by the kind of story you want to hear.';
  const context = {
    ...baseContext({ section: 'genres', images: siteImages, assets, now }),
    look: 'gold',
    genreTabs: await genreTabs(),
    page: {
      title: `Old-Time Radio Genres | ${config.siteName}`,
      description: fitDescription(intro),
      canonical: absolute('/genre/'),
      ogImage: absolute(siteImages.heroOg),
    },
    breadcrumb: crumbs,
    intro,
    genres,
    jsonld: [
      breadcrumbLd(crumbs),
      collectionLd({
        name: 'Old-time radio genres', description: intro, url: absolute('/genre/'),
        items: genres.map((g) => ({ url: `/genre/${g.slug}/`, name: g.name })),
      }),
    ],
  };
  await renderPage('pages/genre-list.njk', '/genre/', context);
  return [{ path: '/genre/', images: [] }];
}
