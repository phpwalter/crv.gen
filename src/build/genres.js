// Genre pages: /genre/ (all genres) and /genre/<slug>/ (one genre and its shows).
import { config } from '../config.js';
import { data } from '../data/index.js';
import { dailyPick, localDate } from '../lib/daily-pick.js';
import { genreBanner } from '../images/cards.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { withShowCards, withGenreCards, years } from './cards.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';

const MORE_GENRES = 4;

function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it.label, ...(it.href ? { item: absolute(it.href) } : {}),
    })),
  };
}

function collectionLd({ name, description, url, items }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name, description, url,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(it.url), name: it.name })),
    },
  };
}

// "1930–1962" across a list of shows; '' when there are none.
function yearSpan(shows) {
  const all = shows.flatMap((s) => [s.firstYear, s.lastYear]).filter(Boolean);
  if (!all.length) return '';
  return years(Math.min(...all), Math.max(...all));
}

export async function buildGenrePages({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const date = localDate(config.home.timezone, now);
  const genres = await withGenreCards(await db.genres());
  const allShows = await db.shows();
  const pages = [];

  for (const genre of genres) {
    const shows = (await withShowCards(allShows.filter((s) => s.genre === genre.slug)))
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    const banner = await genreBanner(genre);
    const urlPath = `/genre/${genre.slug}/`;
    const span = yearSpan(shows);
    const summary = shows.length
      ? [`${shows.length} ${shows.length === 1 ? 'show' : 'shows'}`, span].filter(Boolean).join(' · ')
      : '';
    const crumbs = [{ label: 'Home', href: '/' }, { label: 'Genres', href: '/genre/' }, { label: genre.name }];
    const others = genres.filter((g) => g.slug !== genre.slug && g.img);

    const context = {
      ...baseContext({ section: 'genres', images: siteImages, assets, now }),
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
        bodyClass: 'page-genre',
      },
      breadcrumb: crumbs,
      genre: { ...genre, banner, summary, alt: genre.cardAlt || genre.name },
      shows,
      moreGenres: dailyPick(others, MORE_GENRES, date, `more-${genre.slug}`, (g) => g.slug),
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
  const db = await data();
  const genres = await withGenreCards(await db.genres());
  const allShows = await db.shows();
  const counted = genres.map((g) => ({ ...g, showCount: allShows.filter((s) => s.genre === g.slug).length }));
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Genres' }];
  const intro = 'Mystery, comedy, westerns, science fiction and more: browse the collection by the kind of story you want to hear.';
  const context = {
    ...baseContext({ section: 'genres', images: siteImages, assets, now }),
    page: {
      title: `Old-Time Radio Genres | ${config.siteName}`,
      description: fitDescription(intro),
      canonical: absolute('/genre/'),
      ogImage: absolute(siteImages.heroOg),
      bodyClass: 'page-genre-list',
    },
    breadcrumb: crumbs,
    intro,
    genres: counted,
    jsonld: [
      breadcrumbLd(crumbs),
      collectionLd({
        name: 'Old-time radio genres', description: intro, url: absolute('/genre/'),
        items: counted.map((g) => ({ url: `/genre/${g.slug}/`, name: g.name })),
      }),
    ],
  };
  await renderPage('pages/genre-list.njk', '/genre/', context);
  return [{ path: '/genre/', images: [] }];
}
