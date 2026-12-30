// Home page: the welcome banner, the shows with recordings, every genre, well-known voices and A–Z.
import { config } from '../config.js';
import { data } from '../data/index.js';
import { localDate } from '../lib/daily-pick.js';
import { portraitLarge } from '../images/people.js';
import { withShowCards, showAlt, genreAlt } from './cards.js';
import { genreTiles, genreTabs } from './genres.js';
import { letterOf, letters } from './shows.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { creditsByShow, creditTotals } from '../lib/person-text.js';
import { fitTitle } from '../lib/seo-text.js';

const DESCRIPTION = 'Explore classic radio shows from the golden age of radio: episode logs, airdates, casts and characters, with recordings to listen to.';
const COLLECTION_CARDS = 12;
// Actors listeners know, each in more than twenty shows.
const VOICES = ['william-conrad', 'lurene-tuttle', 'hans-conried', 'virginia-gregg', 'howard-mcnear', 'betty-lou-gerson', 'paul-frees', 'jeanette-nolan'];

export { showAlt, genreAlt };

/** Shows with recordings, the fullest collections first. */
export function inCollection(shows) {
  return shows.filter((s) => s.stock.kind !== 'none').sort((a, b) => b.stock.count - a.stock.count || a.sortKey.localeCompare(b.sortKey));
}

async function voices(db) {
  const people = new Map((await db.people()).map((p) => [p.slug, p]));
  const out = [];
  for (const slug of VOICES) {
    const person = people.get(slug);
    const portrait = person && await portraitLarge(person);
    if (!portrait || portrait.placeholder) continue;
    const detail = await db.personDetail(slug);
    out.push({ slug, name: person.name, portrait, shows: creditTotals(creditsByShow(detail)).shows });
  }
  return out;
}

export async function buildHome({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const shows = await withShowCards(await db.shows());
  const collection = inCollection(shows);
  const genres = await genreTiles();

  const context = {
    ...baseContext({ section: 'home', images: siteImages, assets, now }),
    look: 'gold',
    genreTabs: await genreTabs(),
    page: {
      isHome: true,
      title: fitTitle(
        `${config.siteName} — Old-Time Radio Shows, Episodes & Casts`,
        `${config.siteName} — Old-Time Radio Shows`,
      ),
      description: DESCRIPTION,
      canonical: absolute('/'),
      ogImage: absolute(siteImages.heroOg),
    },
    home: {
      showCount: shows.length,
      collectionCount: collection.length,
      shows: collection.slice(0, COLLECTION_CARDS),
      genres: genres.filter((g) => g.slug !== 'other'),
      genreCount: genres.length,
      voices: await voices(db),
      peopleCount: (await db.people()).length,
      letters: letters(shows.map(letterOf)),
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

  return { file: await renderPage('pages/home.njk', '/', context), date: localDate(config.home.timezone, now), context };
}
