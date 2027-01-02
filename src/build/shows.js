// Show pages: /shows/ (every show, A–Z) and /shows/<slug>/ (one show).
import { config } from '../config.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { portraitThumb } from '../images/people.js';
import { withShowCards, years } from './cards.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd, collectionLd } from '../seo/jsonld.js';
import { formatDate, isoDate, yearRange, runLine, castGroups, creditLine, recordingLabel, fallbackDescription, paragraphs, castCharacters, principalCast, staffGroups, staffLine } from '../lib/show-text.js';
import { episodePath } from '../lib/episode-url.js';
import { serialTitles } from '../lib/episode-title.js';
import { loadFeature, featureContext, buildCategoryPages } from './feature.js';
import { adventureContext, buildAdventurePages, characterPagesByName, characterIndex, serialsOf, adventurePeoplePages, characterPortraits } from './feature-adventure.js';
import { characterPanel } from '../lib/show-characters.js';
import { episodeGroups, hasSerials, mostlySerial } from '../lib/episode-groups.js';
import { isWriter } from '../lib/roles.js';
import { showLook } from '../lib/show-look.js';
import { stock, survival, lead, sourceList } from '../lib/stock.js';
import { genreTabs } from './genres.js';
import { showBanner } from './show-banner.js';
import { playIndex, shortCount, showRankFact } from '../lib/plays.js';

// Page types that exist yet. Names and titles become links once their pages are built,
// so the site never links to a page that isn't there.
export const LINKED = Object.freeze({ people: true, episodes: true });

// The show page names its principal cast (top 6 by episodes, or a serial's main cast), and its
// top 6 writers and top 6 crew; everyone is on /shows/<slug>/cast/, /writers/ and /crew/.
// Every show has all three sections and all three pages, even when one is empty (Walter, 2026-12-18).
const PRINCIPAL_CAST = 6;
const PRINCIPAL_STAFF = 6;
// The show page lists only the start of the run; every episode is on /shows/<slug>/episodes/ (Walter, 2026-12-20).
export const PREVIEW_ROWS = 10;
export const PREVIEW_GROUPS = 6;
export const PEOPLE_PAGES = Object.freeze({
  cast: { title: 'Cast', full: 'Full cast', noun: ['performer', 'performers'] },
  writers: { title: 'Writers', full: 'All writers', noun: ['writer', 'writers'] },
  crew: { title: 'Crew', full: 'Full crew', noun: ['crew member', 'crew'] },
});

/** The A–Z letter a show is listed under ("0–9" for a number). */
export const letterOf = (s) => (/^[a-z]/.test(s.sortKey) ? s.sortKey[0].toUpperCase() : '0–9');
/** Each letter once, "0–9" first; `id` is its place on /shows/. */
export const letters = (list) => [...new Set(list)].sort((a, b) => (b === '0–9') - (a === '0–9') || a.localeCompare(b))
  .map((label) => ({ label, id: label === '0–9' ? 'l-0' : `l-${label}` }));

export async function buildShowIndex({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const [shows, genres] = [await withShowCards(await db.shows()), await db.genres()];
  shows.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const intro = 'Every program in the Classic Radio Vault, from detective serials and westerns to comedy, '
    + 'science fiction and the great anthology theaters. Choose a show for its episodes, cast and broadcast history.';
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Shows' }];

  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    look: 'gold',
    page: {
      title: fitTitle(`Old-Time Radio Shows A–Z | ${config.siteName}`, 'Old-Time Radio Shows A–Z'),
      description: fitDescription(intro),
      canonical: absolute('/shows/'),
      ogImage: absolute(siteImages.heroOg),
    },
    breadcrumb: crumbs,
    intro,
    genreTabs: await genreTabs('all'),
    letters: letters(shows.map(letterOf)),
    genres: genres.filter((g) => shows.some((s) => s.genre === g.slug)),
    shows: shows.map((s) => ({ ...s, letter: letterOf(s) })),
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

/** `subpagesFor` (slugs) builds the episode list, people and character pages of those shows only (the design site). */
export async function buildShowPages({ siteImages, assets, now = new Date(), only = null, subpagesFor = null }) {
  const db = await data();
  const genres = await db.genres();
  const genreBySlug = new Map(genres.map((g) => [g.slug, g]));
  const cards = await withShowCards(await db.shows());
  const pages = [];

  for (const card of cards) {
    if (only && !only.includes(card.slug)) continue;
    const [show, episodes, people, plays, streams] = await Promise.all([
      db.showDetail(card.slug), db.showEpisodes(card.slug), db.showPeople(card.slug), db.showPlays ? db.showPlays(card.slug) : { episodes: [], meta: {} },
      db.showStreams ? db.showStreams(card.slug) : new Set(),
    ]);
    if (!show) continue;
    const feature = await loadFeature(card);
    // Main Characters and character pages: adventure shows make their own; every other show with characters gets these.
    const panel = feature?.layout === 'adventure' ? null : await regularCharacters({ db, card, show, episodes, people });
    const page = await buildShowPage({ card, show, episodes, people, plays, streams, genre: genreBySlug.get(card.genre), related: relatedShows(card, cards), feature, panel, db, siteImages, assets, now });
    pages.push({ path: page.path, noindex: page.noindex, images: page.images });
    if (subpagesFor && !subpagesFor.includes(card.slug)) continue;
    // Every episode on its own page; a featured show with category pages has its own "All Episodes" page.
    if (episodes.length && (!feature || feature.layout === 'adventure')) pages.push(await buildEpisodesPage({ card, show, page, siteImages, assets, now }));
    // Every show's full cast, writers and crew; an adventure-layout show makes its own where it has them.
    const own = feature?.layout === 'adventure' ? adventurePeoplePages(feature) : new Set();
    const banner = feature?.layout === 'adventure' ? null : await showBanner(card.slug, card.genre);
    for (const kind of Object.keys(PEOPLE_PAGES)) {
      if (!own.has(kind)) pages.push(await buildPeoplePage({ banner, kind, card, show, episodes, people, feature, panel, db, siteImages, assets, now }));
    }
    if (feature?.layout === 'adventure') pages.push(...await buildAdventurePages({ feature, card, show, episodes, db, siteImages, assets, now }));
    else if (feature) pages.push(...await buildCategoryPages({ feature, card, show, episodes, streams, siteImages, assets, now }));
    // The Characters page, and a page for each main character (adventure shows have their own).
    if (panel) {
      pages.push(await buildCharactersPage({ banner, card, show, panel, siteImages, assets, now }));
      for (const c of panel.main) pages.push(await buildCharacterPage({ banner, card, show, panel, character: c, hasEpisodes: episodes.length > 0, siteImages, assets, now }));
    }
  }
  return pages;
}

const RELATED = 6;
/** Other shows of the same genre with art, those with recordings first. */
export function relatedShows(card, cards) {
  return cards.filter((c) => c.genre === card.genre && c.slug !== card.slug && c.img)
    .sort((a, b) => b.stock.count - a.stock.count || a.sortKey.localeCompare(b.sortKey)).slice(0, RELATED);
}

async function buildShowPage({ card, show, episodes, people, plays = { episodes: [], meta: {} }, streams = new Set(), genre, related = [], feature = null, panel = null, db = null, siteImages, assets, now }) {
  const playStats = playIndex(plays);
  const serial = serialTitles(episodes);
  const urlPath = `/shows/${card.slug}/`;
  const span = yearRange(show.first_aired, show.last_aired);
  const { performers } = castGroups(people);
  const featured = [];
  // Character names link to the character's own page, for shows that have them.
  const pages = panel ? panel.pagesByName : (db ? await characterPagesByName({ db, card, feature, show, episodes, people }) : new Map());
  const principal = principalCast(performers, { mainPlayers: await mainPlayers({ db, card, show, episodes }), top: PRINCIPAL_CAST });
  for (const p of principal) featured.push({ ...p, thumb: await portraitThumb(p), line: creditLine(p), ...castCharacters(p.characters, 3, pages) });
  const fullCast = performers.length ? { href: `${urlPath}cast/`, count: performers.length } : null;
  const staff = staffGroups(people);
  const section = async (kind, list) => {
    const featured = [];
    for (const p of list.slice(0, PRINCIPAL_STAFF)) featured.push({ ...p, thumb: await portraitThumb(p), line: staffLine(p), as: [] });
    return { featured, full: list.length ? { href: `${urlPath}${kind}/`, count: list.length } : null };
  };
  const c = show.completeness || {};
  const description = show.description || '';

  // Every show page has the same facts in the same order; an unknown value shows a dash. Without episodes nothing is played.
  const facts = [
    { label: 'On the air', value: span || '—' },
    genre ? { label: 'Genre', value: genre.name, href: `/genre/${genre.slug}/` } : { label: 'Genre', value: '—' },
    ...(episodes.length ? [{ label: 'Plays', value: shortCount(playStats.total) }, showRankFact(playStats)] : []),
  ];
  const episodeHref = (e) => episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.id });
  const byId = new Map(episodes.map((e) => [e.id, e]));
  const mostPlayed = playStats.top.map((id) => byId.get(id)).filter(Boolean).map((e) => ({
    rank: playStats.byId.get(e.id).rank,
    title: serial(e) || e.title || 'Untitled',
    number: e.episode_number,
    year: e.released ? String(e.released).slice(0, 4) : null,
    plays: `${playStats.byId.get(e.id).label} plays`,
    href: LINKED.episodes ? episodeHref(e) : null,
  }));

  const rows = episodeRows({ card, episodes, serial, playStats, streams });
  const groups = LINKED.episodes && mostlySerial(episodes)
    ? episodeGroups(episodes, { hrefOf: (e) => episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.id }) })
    : null;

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
    },
    breadcrumb: crumbs,
    linked: LINKED,
    genreTabs: await genreTabs(card.genre),
    look: showLook(card),
    genre,
    related,
    // The first episode that plays here, if any does.
    listen: rows.find((r) => r.listen) || null,
    show: {
      ...card,
      title: show.title,
      lead: show.summary || lead(description),
      stock: stock({ logged: episodes.length, onHand: episodes.filter((e) => e.on_hand).length, streams: streams.size }),
      paragraphs: paragraphs(description),
      facts,
      survival: survival(episodes.length, c),
      runs: (show.network_runs || []).map(runLine),
      alternateTitles: (show.alternate_titles || []).map((t) => (typeof t === 'string' ? t : t.title)).filter(Boolean),
      sources: sourceList(show.sources),
      characters: show.characters || [],
    },
    cast: { featured, full: fullCast, writers: await section('writers', staff.writers), crew: await section('crew', staff.crew), labels: PEOPLE_PAGES },
    episodes: rows,
    episodesPreview: rows.slice(0, PREVIEW_ROWS),
    allEpisodes: episodes.length ? { href: `${urlPath}episodes/`, count: episodes.length.toLocaleString('en-US') } : null,
    playsShown: playStats.shown,
    listenShown: rows.some((r) => r.listen),
    mostPlayed,
    // Mostly-serial shows list episodes by serial (the Adventures by Morse layout); others keep the table.
    serialGroups: groups ? groups.slice(0, PREVIEW_GROUPS) : null,
    allSerialGroups: groups,
    jsonld: [breadcrumbLd(crumbs), seriesLd({ show, card, urlPath, genre, episodes, performers, people, description: metaDescription })],
  };
  // A featured show (feature/feature.json in its art folder) opens with a featured episode and links to its sections;
  // its episode list moves to /shows/<slug>/episodes/ and the category pages.
  let template = 'pages/show.njk';
  context.mainChars = panel;
  context.show.characters = [];   // shown by the Main Characters panel (mainChars, or the adventure layout's own)
  if (feature) {
    const adventure = feature.layout === 'adventure';
    context.feature = adventure ? await adventureContext({ feature, card, episodes, db: await data(), now }) : await featureContext({ feature, card, episodes, now });
    if (adventure) {
      context.mainChars = context.feature.characters;
      if (context.feature.banner) context.page.ogImage = absolute(context.feature.banner.src);
    }
    context.related = [];
    template = 'pages/show-feature.njk';
  }
  await renderPage(template, urlPath, context);
  return {
    path: urlPath,
    noindex: context.page.noindex,
    images: card.img ? [absolute(card.img.src)] : [],
    context,
  };
}

/** The episode table's rows: title (serial part titles), link, date, recording, plays, and whether it plays here. */
export function episodeRows({ card, episodes, serial = () => null, playStats = { byId: new Map() }, streams = new Set() }) {
  return episodes.map((e) => ({
    ...e,
    title: serial(e) || (e.title && e.title.toLowerCase() !== 'unknown' ? e.title : null),
    partInTitle: !!serial(e),
    href: LINKED.episodes ? episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.id }) : null,
    date: formatDate(e.released, e.released_precision),
    datetime: isoDate(e.released, e.released_precision),
    status: recordingLabel(e.recording_status),
    plays: playStats.byId.get(e.id)?.label || null,
    listen: streams.has(Number(e.id)),
  }));
}

/**
 * Episode rows by year first aired, oldest first; rows with no date last, under "Date unknown".
 * Within a year the rows keep their order (episode number).
 */
export function byYear(rows) {
  const groups = new Map();
  for (const r of rows) {
    const y = r.released ? String(r.released).slice(0, 4) : null;
    if (!groups.has(y)) groups.set(y, []);
    groups.get(y).push(r);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === null) - (b === null) || String(a).localeCompare(String(b)))
    .map(([y, list]) => ({ year: y || 'Date unknown', id: y ? `y${y}` : 'y-unknown', rows: list }));
}

/** /shows/<slug>/episodes/: every episode of the show, by year (or by serial), with the show page's columns. */
async function buildEpisodesPage({ card, show, page, siteImages, assets, now }) {
  const urlPath = `/shows/${card.slug}/episodes/`;
  const c = page.context;
  const count = `${c.episodes.length.toLocaleString('en-US')} ${c.episodes.length === 1 ? 'episode' : 'episodes'}`;
  const years = c.allSerialGroups ? null : byYear(c.episodes);
  const crumbs = [
    { label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' },
    { label: show.title, href: `/shows/${card.slug}/` }, { label: 'All Episodes' },
  ];
  const span = yearRange(show.first_aired, show.last_aired);
  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: fitTitle(
        `All Episodes — ${show.title}${span ? ` (${span})` : ''} | ${config.siteName}`,
        `All Episodes — ${show.title} | ${config.siteName}`,
        `${show.title} Episodes`,
      ),
      description: fitDescription(`Every episode of ${show.title}: ${count}${span ? `, ${span}` : ''}, with air dates and what survives.`),
      canonical: absolute(urlPath),
      ogImage: c.page.ogImage,
      noindex: false,
    },
    breadcrumb: crumbs,
    genreTabs: await genreTabs(card.genre),
    look: showLook(card),
    show: { slug: card.slug, title: show.title, stock: c.show.stock },
    count,
    episodes: c.episodes,
    years,
    yearNav: years && years.length > 1 ? years.map((y) => ({ label: y.year, href: `#${y.id}`, count: y.rows.length })) : null,
    serialGroups: c.allSerialGroups,
    playsShown: c.playsShown,
    listenShown: c.listenShown,
    jsonld: [
      breadcrumbLd(crumbs),
      collectionLd({
        name: `${show.title}: All Episodes`, description: `Every episode of ${show.title}.`, url: absolute(urlPath),
        items: c.episodes.slice(0, 100).filter((e) => e.href).map((e) => ({ url: e.href, name: e.title || `Episode ${e.episode_number}` })),
      }),
    ],
  };
  await renderPage('pages/show-episodes.njk', urlPath, context);
  return { path: urlPath, images: [] };
}

export function seriesLd({ show, card, urlPath, genre, episodes, performers, people = [], description }) {
  const person = (p) => ({ '@type': 'Person', name: p.name, ...(LINKED.people ? { url: absolute(`/people/${p.slug}/`) } : {}) });
  const actor = performers.slice(0, 10).map(person);
  // Directors, writers (author) and producers: up to 10 each, most episodes first, each person once.
  const top = (test) => {
    const seen = new Set();
    return people.filter((p) => test(p.role.name)).sort((a, b) => (b.episodes || 0) - (a.episodes || 0))
      .filter((p) => !seen.has(p.slug) && seen.add(p.slug)).slice(0, 10).map(person);
  };
  const director = top((r) => r === 'Director');
  const author = top((r) => isWriter(r));
  const producer = top((r) => r === 'Producer');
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
    ...(director.length ? { director } : {}),
    ...(author.length ? { author } : {}),
    ...(producer.length ? { producer } : {}),
    ...(show.language ? { inLanguage: show.language } : {}),
    ...(show.country ? { countryOfOrigin: { '@type': 'Country', name: show.country } } : {}),
  };
}

/**
 * Names of everyone who played a serial's leading characters, or null for a show that is not a
 * Serial or has no character data. Leading here means in at least a third of the serials: a wider
 * bar than the main-character pages use (half), so a long-running lead who sat out some serials
 * still counts (I Love a Mystery's Reggie York: 48 of 97).
 */
async function mainPlayers({ db, card, show, episodes }) {
  if (!db || show.format !== 'Serial' || !hasSerials(episodes)) return null;
  const serials = serialsOf(card, episodes);
  const chars = await characterIndex({ db, card, show, serials, people: await db.people() });
  const leads = chars.filter((c) => (serials.length > 1 ? c.serials.length >= serials.length / 3 : c.count >= episodes.length / 4));
  return new Set(leads.flatMap((c) => c.playedBy.map((p) => p.name)));
}

/** What a section page shows across its top when the show has a banner: the page name on the painting, and links to the other sections. */
function bannerContext(banner, { showPath, panel, key, ...page }) {
  if (!banner) return {};
  const sections = [...(panel ? [{ key: 'characters', label: 'Characters' }] : []), ...Object.entries(PEOPLE_PAGES).map(([k, p]) => ({ key: k, label: p.title }))];
  return {
    section: { kind: key, backdrop: banner.backdrop, image: banner.art, card: true, ...page },
    sections: sections.map((s) => ({ ...s, href: `${showPath}${s.key}/`, current: s.key === key })),
  };
}

/**
 * /shows/<slug>/cast/, /writers/ and /crew/: everyone in that section, most episodes first, each
 * linked to their page. Built for every show; an empty one says so and stays out of search.
 */
async function buildPeoplePage({ banner = null, kind, card, show, episodes, people, feature, panel = null, db, siteImages, assets, now }) {
  const label = PEOPLE_PAGES[kind];
  const showPath = `/shows/${card.slug}/`;
  const urlPath = `${showPath}${kind}/`;
  const list = [];
  if (kind === 'cast') {
    const { performers } = castGroups(people);
    const pages = panel ? panel.pagesByName : (db ? await characterPagesByName({ db, card, feature, show, episodes, people }) : new Map());
    for (const p of [...performers].sort((a, b) => (b.episodes || 0) - (a.episodes || 0) || String(a.name).localeCompare(b.name))) {
      list.push({ ...p, thumb: await portraitThumb(p), line: creditLine(p), ...castCharacters(p.characters, 6, pages) });
    }
  } else {
    for (const p of staffGroups(people)[kind]) list.push({ ...p, thumb: await portraitThumb(p), line: staffLine(p), as: [] });
  }
  const span = yearRange(show.first_aired, show.last_aired);
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, { label: show.title, href: showPath }, { label: label.title }];
  const names = list.slice(0, 3).map((p) => p.name).join(', ');
  const count = `${list.length} ${list.length === 1 ? label.noun[0] : label.noun[1]}`;
  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: names
        ? fitTitle(`${show.title} ${label.title} — ${names} and More | ${config.siteName}`, `${show.title} ${label.title} | ${config.siteName}`, `${show.title} ${label.title}`)
        : fitTitle(`${show.title} ${label.title} | ${config.siteName}`, `${show.title} ${label.title}`),
      description: fitDescription(list.length
        ? `${label.title} of ${show.title}${span ? ` (${span})` : ''}: ${count}, led by ${names}, with their episodes.`
        : `${label.title} of ${show.title}${span ? ` (${span})` : ''}: none recorded yet.`),
      canonical: absolute(urlPath),
      ogImage: absolute(card.img ? card.img.src : siteImages.heroOg),
      noindex: list.length === 0,
    },
    breadcrumb: crumbs,
    linked: LINKED,
    genreTabs: await genreTabs(card.genre),
    look: showLook(card),
    show: { ...card, title: show.title, href: showPath },
    list: { kind, title: label.title, heading: label.full, count },
    cast: list,
    ...bannerContext(banner, { showPath, panel, key: kind, name: label.title, intro: list.length ? `${count}, most episodes first.` : 'None recorded yet.' }),
    jsonld: [breadcrumbLd(crumbs)],
  };
  await renderPage('pages/show-cast.njk', urlPath, context);
  return { path: urlPath, noindex: list.length === 0, images: [] };
}


/**
 * /shows/<slug>/characters/: every character of a show, in the panel's order, each with its portrait,
 * description and who played them; main characters link to their own pages.
 */
async function buildCharactersPage({ banner = null, card, show, panel, siteImages, assets, now }) {
  const showPath = `/shows/${card.slug}/`;
  const urlPath = panel.href;
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, { label: show.title, href: showPath }, { label: 'Characters' }];
  const names = panel.all.slice(0, 3).map((c) => c.name).join(', ');
  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: fitTitle(`${show.title} Characters — ${names} and More | ${config.siteName}`, `${show.title} Characters | ${config.siteName}`, `${show.title} Characters`),
      description: fitDescription(`Characters of ${show.title}: ${panel.total}, led by ${names}, with who played them.`),
      canonical: absolute(urlPath),
      ogImage: absolute(card.img ? card.img.src : siteImages.heroOg),
      noindex: false,
    },
    breadcrumb: crumbs,
    genreTabs: await genreTabs(card.genre),
    look: showLook(card),
    show: { ...card, title: show.title, href: showPath },
    characters: panel.all.map((c) => ({ ...c, href: c.page })),
    total: panel.total,
    ...bannerContext(banner, { showPath, panel, key: 'characters', name: 'Characters', intro: `${panel.total} ${panel.total === 1 ? 'character' : 'characters'}, main characters first, with who played them.` }),
    jsonld: [breadcrumbLd(crumbs)],
  };
  await renderPage('pages/show-characters.njk', urlPath, context);
  return { path: urlPath, noindex: false, images: [] };
}


/** A regular show's characters (null without any): the panel, with episode data and portraits where there are some. */
async function regularCharacters({ db, card, show, episodes, people }) {
  if (!db || !(show.characters || []).length) return null;
  const index = episodes.length ? await characterIndex({ db, card, show, serials: serialsOf(card, episodes), people: await db.people() }) : [];
  return characterPanel({
    characters: show.characters, people, index, portraits: await characterPortraits(db, card), base: `/shows/${card.slug}/characters/`,
  });
}

/**
 * /shows/<slug>/characters/<character>/: one main character, as on Adventures by Morse: portrait,
 * description, who played them and every episode they are in (where the show's log records it).
 */
async function buildCharacterPage({ banner = null, card, show, panel, character: c, hasEpisodes = false, siteImages, assets, now }) {
  const showPath = `/shows/${card.slug}/`;
  const urlPath = c.page;
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, { label: show.title, href: showPath },
    { label: 'Characters', href: panel.href }, { label: c.name }];
  const players = c.playedBy.slice(0, 3).map((p) => p.name).join(', ');
  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: fitTitle(`${c.name} — ${show.title} Character | ${config.siteName}`, `${c.name} — ${show.title}`, c.name),
      description: fitDescription(c.text
        ? `${c.name} in ${show.title}: ${c.text}${players ? ` Played by ${players}.` : ''}`
        : `${c.name}, a character in ${show.title}${players ? `, played by ${players}` : ''}.`),
      canonical: absolute(urlPath),
      ogImage: absolute(c.portrait ? c.portrait.large.src : (card.img ? card.img.src : siteImages.heroOg)),
      noindex: !c.text && !c.episodes.length,
    },
    breadcrumb: crumbs,
    genreTabs: await genreTabs(card.genre),
    look: showLook(card),
    show: { ...card, title: show.title, href: showPath },
    character: c,
    hasEpisodes,
    ...bannerContext(banner, { showPath, panel, key: 'characters', heading: c.name, intro: c.text, ...(c.portrait ? { kind: 'character', image: { ...c.portrait.large, alt: c.portrait.large.alt || c.name } } : {}) }),
    charactersHref: panel.href,
    jsonld: [breadcrumbLd(crumbs)],
  };
  await renderPage('pages/show-character.njk', urlPath, context);
  return { path: urlPath, noindex: context.page.noindex, images: [] };
}
