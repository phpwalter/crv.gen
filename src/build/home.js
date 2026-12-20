// Home page: hero, collection stats, 6 featured shows and 4 genres picked at
// random once a day (seeded by the date in SITE_TIMEZONE).
import { config } from '../config.js';
import { data } from '../data/index.js';
import { dailyPick, localDate } from '../lib/daily-pick.js';
import { withShowCards, withGenreCards, showAlt, genreAlt } from './cards.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { fitTitle } from '../lib/seo-text.js';

const SUBTITLE = 'The Greatest Radio Programs of the 1930s, 1940s and 1950s';
// Meta description (search results): shorter than the on-page intro.
const DESCRIPTION = 'Explore classic radio shows from the golden age of radio: episode logs, airdates, casts and characters, with recordings to listen to.';
const INTRO = 'Step back in time and explore hundreds of classic radio shows, thousands of episodes, '
  + 'and the unforgettable voices that brought stories, adventure, mystery and laughter to life.';

// 5370 → "5,000+", 214 → "200+", 42 → "42", 2,931,984 → "2,900,000+"
export function roundedPlus(n) {
  if (n < 100) return String(n);
  const step = n >= 1_000_000 ? 100_000 : n >= 100_000 ? 10_000 : n >= 1000 ? 1000 : 100;
  return `${(Math.floor(n / step) * step).toLocaleString('en-US')}+`;
}

export { showAlt, genreAlt };

// The home page's era label: fixed, not computed from air dates (later revival
// series would stretch it well past the golden age).
export const GOLDEN_AGE = '1930s – 1950s';

// Home page only: a show is featured when it has episodes logged, a genre when
// it has shows. Everything still has its own page and appears on /genre/ and
// the show listings. Sample data has no episode counts, so it isn't filtered.
export function featuredShows(shows) {
  return shows.filter((s) => s.episodes === undefined || (s.episodes?.logged ?? 0) > 0);
}

export function featuredGenres(genres, shows) {
  const used = new Set(shows.map((s) => s.genre).filter(Boolean));
  return genres.filter((g) => used.has(g.slug));
}

export async function buildHome({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const date = localDate(config.home.timezone, now);

  // Featured: shows with episodes and genres with shows, and only those with card art.
  const allShows = await db.shows();
  const shows = (await withShowCards(featuredShows(allShows))).filter((s) => s.img);
  const genres = (await withGenreCards(featuredGenres(await db.genres(), allShows))).filter((g) => g.img);

  const stats = await db.stats();
  const title = fitTitle(
    `${config.siteName} — Old-Time Radio Shows, Episodes & Casts`,
    `${config.siteName} — Old-Time Radio Shows`,
  );

  const context = {
    ...baseContext({ section: 'home', images: siteImages, assets, now }),
    page: {
      isHome: true,
      title,
      description: DESCRIPTION,
      canonical: absolute('/'),
      ogImage: absolute(siteImages.heroOg),
      bodyClass: 'page-home',
    },
    home: {
      hero: { ...siteImages.hero, alt: `${config.siteName} — The Golden Age of Broadcasting` },
      subtitle: SUBTITLE,
      intro: INTRO,
      stats: [
        { value: roundedPlus(stats.showCount), label: 'Radio Shows' },
        { value: roundedPlus(stats.episodeCount), label: 'Episodes' },
        ...(stats.playCount >= 100 ? [{ value: roundedPlus(stats.playCount), label: 'Plays', wide: stats.playCount >= 1_000_000 }] : []),
        { value: GOLDEN_AGE, label: 'The Golden Age', wide: true },
        { value: '100%', label: 'Free to Explore' },
      ],
      shows: dailyPick(shows, config.home.showCount, date, 'shows', (s) => s.slug),
      genres: dailyPick(genres, config.home.genreCount, date, 'genres', (g) => g.slug),
    },
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: config.siteName,
        url: absolute('/'),
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: absolute('/search/?q={search_term_string}') },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: config.siteName,
        url: absolute('/'),
        logo: absolute(siteImages.medallion),
      },
    ],
  };

  return { file: await renderPage('pages/home.njk', '/', context), date, context };
}
