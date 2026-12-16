// Show pages: /shows/ (every show, A–Z) and /shows/<slug>/ (one show).
import { config } from '../config.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { portraitThumb } from '../images/people.js';
import { withShowCards, years } from './cards.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd, collectionLd } from '../seo/jsonld.js';
import { formatDate, yearRange, runLine, castGroups, creditLine, recordingLabel, fallbackDescription, paragraphs, castCharacters } from '../lib/show-text.js';
import { episodePath } from '../lib/episode-url.js';
import { serialTitles } from '../lib/episode-title.js';
import { loadFeature, featureContext, buildCategoryPages } from './feature.js';
import { adventureContext, buildAdventurePages, characterPagesByName } from './feature-adventure.js';
import { episodeGroups, hasSerials } from '../lib/episode-groups.js';

// Page types that exist yet. Names and titles become links once their pages are built,
// so the site never links to a page that isn't there.
export const LINKED = Object.freeze({ people: true, episodes: true });

// Cast entries shown with a portrait and their characters; the rest are listed by name.
const FEATURED_CAST = 24;

export async function buildShowIndex({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const [shows, genres] = [await withShowCards(await db.shows()), await db.genres()];
  shows.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const genreName = new Map(genres.map((g) => [g.slug, g.name]));
  const all = shows.flatMap((s) => [s.firstYear, s.lastYear]).filter(Boolean);
  const intro = 'Every program in the Classic Radio Vault, from detective serials and westerns to comedy, '
    + 'science fiction and the great anthology theaters. Choose a show for its episodes, cast and broadcast history.';
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Shows' }];

  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: fitTitle(`Old-Time Radio Shows A–Z | ${config.siteName}`, 'Old-Time Radio Shows A–Z'),
      description: fitDescription(intro),
      canonical: absolute('/shows/'),
      ogImage: absolute(siteImages.heroOg),
      bodyClass: 'page-show-list',
    },
    breadcrumb: crumbs,
    intro,
    summary: [`${shows.length} shows`, all.length ? years(Math.min(...all), Math.max(...all)) : ''].filter(Boolean).join(' · '),
    genres: genres.filter((g) => shows.some((s) => s.genre === g.slug)),
    shows: shows.map((s) => ({ ...s, genreName: genreName.get(s.genre) || '' })),
    jsonld: [
      breadcrumbLd(crumbs),
      collectionLd({
        name: 'Old-time radio shows', description: intro, url: absolute('/shows/'),
        items: shows.map((s) => ({ url: `/shows/${s.slug}/`, name: s.title })),
      }),
    ],
  };
  await renderPage('pages/show-list.njk', '/shows/', context);
  return [{ path: '/shows/', images: [] }];
}

export async function buildShowPages({ siteImages, assets, now = new Date(), only = null }) {
  const db = await data();
  const genres = await db.genres();
  const genreBySlug = new Map(genres.map((g) => [g.slug, g]));
  const cards = await withShowCards(await db.shows());
  const pages = [];

  for (const card of cards) {
    if (only && !only.includes(card.slug)) continue;
    const [show, episodes, people] = await Promise.all([
      db.showDetail(card.slug), db.showEpisodes(card.slug), db.showPeople(card.slug),
    ]);
    if (!show) continue;
    const feature = await loadFeature(card);
    pages.push(await buildShowPage({ card, show, episodes, people, genre: genreBySlug.get(card.genre), feature, db, siteImages, assets, now }));
    if (feature?.layout === 'adventure') pages.push(...await buildAdventurePages({ feature, card, show, episodes, db, siteImages, assets, now }));
    else if (feature) pages.push(...await buildCategoryPages({ feature, card, show, episodes, siteImages, assets, now }));
  }
  return pages;
}

async function buildShowPage({ card, show, episodes, people, genre, feature = null, db = null, siteImages, assets, now }) {
  const serial = serialTitles(episodes);
  const urlPath = `/shows/${card.slug}/`;
  const span = yearRange(show.first_aired, show.last_aired);
  const { performers, crew } = castGroups(people);
  const featured = [];
  // Character names link to the character's own page, for shows that have them.
  const pages = db ? await characterPagesByName({ db, card, feature, show, episodes, people }) : new Map();
  for (const p of performers.slice(0, FEATURED_CAST)) featured.push({ ...p, thumb: await portraitThumb(p), line: creditLine(p), ...castCharacters(p.characters, 3, pages) });
  const moreCast = performers.slice(FEATURED_CAST).map((p) => ({ ...p, line: creditLine(p), ...castCharacters(p.characters, 2, pages) }));
  const c = show.completeness || {};
  const description = show.description || '';

  const facts = [
    span && { label: 'On the air', value: span },
    genre && { label: 'Genre', value: genre.name, href: `/genre/${genre.slug}/` },
    show.format && show.format !== 'Unknown' && { label: 'Format', value: show.format },
    episodes.length && { label: 'Episodes logged', value: episodes.length.toLocaleString('en-US') },
    c.episodes_surviving != null && episodes.length && { label: 'Surviving', value: Number(c.episodes_surviving).toLocaleString('en-US') },
    c.episodes_on_hand && { label: 'In the collection', value: Number(c.episodes_on_hand).toLocaleString('en-US') },
  ].filter(Boolean);

  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, { label: show.title }];
  const metaDescription = fitDescription(description || fallbackDescription(show, episodes.length));

  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: fitTitle(
        ...(span ? [`${show.title} (${span}) — Old-Time Radio Episodes, Cast & Logs | ${config.siteName}`] : []),
        `${show.title} — Old-Time Radio Episodes, Cast & Logs | ${config.siteName}`,
        ...(span ? [`${show.title} (${span}) — Old-Time Radio | ${config.siteName}`] : []),
        `${show.title} | ${config.siteName}`,
        show.title,
      ),
      description: metaDescription,
      canonical: absolute(urlPath),
      ogImage: absolute(card.img ? card.img.src : siteImages.heroOg),
      noindex: !description && episodes.length === 0,   // nothing yet but a title: keep it out of search
      bodyClass: 'page-show',
    },
    breadcrumb: crumbs,
    linked: LINKED,
    show: {
      ...card,
      title: show.title,
      paragraphs: paragraphs(description),
      facts,
      runs: (show.network_runs || []).map(runLine),
      alternateTitles: (show.alternate_titles || []).map((t) => (typeof t === 'string' ? t : t.title)).filter(Boolean),
      sources: (show.sources || []).filter((s) => s.source || s.url),
      characters: show.characters || [],
    },
    cast: { featured, more: moreCast, crew },
    episodes: episodes.map((e) => ({
      ...e,
      title: serial(e) || (e.title && e.title.toLowerCase() !== 'unknown' ? e.title : null),
      partInTitle: !!serial(e),
      href: LINKED.episodes ? episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.id }) : null,
      date: formatDate(e.released, e.released_precision),
      status: recordingLabel(e.recording_status),
    })),
    // Shows with serials list episodes by serial (the Adventures by Morse layout); others keep the table.
    serialGroups: LINKED.episodes && hasSerials(episodes)
      ? episodeGroups(episodes, { hrefOf: (e) => episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.id }) })
      : null,
    jsonld: [breadcrumbLd(crumbs), seriesLd({ show, card, urlPath, genre, episodes, performers, description: metaDescription })],
  };
  // A featured show (feature/feature.json in its art folder) gets its own page design;
  // its episode list moves to /shows/<slug>/episodes/ and the category pages.
  let template = 'pages/show.njk';
  if (feature?.layout === 'adventure') {
    context.feature = await adventureContext({ feature, card, episodes, db: await data(), now });
    context.page.bodyClass = `page-show page-feature theme-noir theme-${context.feature.theme}`;
    if (context.feature.hero) context.page.ogImage = absolute(context.feature.hero.src);
    context.show.characters = [];   // the main characters are shown by the layout; everyone else has a Characters page
    template = 'pages/show-feature-adventure.njk';
  } else if (feature) {
    context.feature = await featureContext({ feature, card, episodes, now });
    context.page.bodyClass = `page-show page-feature theme-${context.feature.theme}`;
    template = 'pages/show-feature.njk';
  }
  await renderPage(template, urlPath, context);
  return {
    path: urlPath,
    noindex: context.page.noindex,
    images: card.img ? [absolute(card.img.src)] : [],
  };
}

function seriesLd({ show, card, urlPath, genre, episodes, performers, description }) {
  const actor = performers.slice(0, 10).map((p) => ({
    '@type': 'Person', name: p.name, ...(LINKED.people ? { url: absolute(`/people/${p.slug}/`) } : {}),
  }));
  return {
    '@context': 'https://schema.org',
    '@type': 'RadioSeries',
    name: show.title,
    url: absolute(urlPath),
    description,
    ...(card.img ? { image: absolute(card.img.src) } : {}),
    ...(genre ? { genre: genre.name } : {}),
    ...(show.first_aired ? { startDate: String(show.first_aired).slice(0, 10) } : {}),
    ...(show.last_aired ? { endDate: String(show.last_aired).slice(0, 10) } : {}),
    ...(episodes.length ? { numberOfEpisodes: episodes.length } : {}),
    ...(actor.length ? { actor } : {}),
    ...(show.language ? { inLanguage: show.language } : {}),
    ...(show.country ? { countryOfOrigin: { '@type': 'Country', name: show.country } } : {}),
  };
}
