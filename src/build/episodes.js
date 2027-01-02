// Episode pages: /shows/<show>/episodes/<nnn>-<title>/ for every episode of every show.
import { config } from '../config.js';
import { isCast } from '../lib/roles.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { withShowCards } from './cards.js';
import { genreTabs } from './genres.js';
import { showLook } from '../lib/show-look.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd } from '../seo/jsonld.js';
import { playIndex, episodePlayFact, listenCounter } from '../lib/plays.js';
import { formatDate, isoDate, recordingLabel, paragraphs } from '../lib/show-text.js';
import { episodePlayer } from '../lib/player.js';
import { episodePath } from '../lib/episode-url.js';
import { sharedLinks } from '../lib/shared-episode.js';
import { episodeArt } from '../images/episodes.js';
import { serialTitles } from '../lib/episode-title.js';
import { isNamedCharacter } from '../lib/characters.js';
import { loadFeature } from './feature.js';
import { serialArt, serialsOf, characterIndexFrom, mainCharacters, characterLinker } from './feature-adventure.js';

const realTitle = (t) => (t && String(t).toLowerCase() !== 'unknown' ? t : null);

/**
 * The name an episode goes by on the site: its title, "Title, Episode N" for a serial
 * part (see lib/episode-title.js), or "Episode 45" when it has no title.
 */
export function episodeLabel(e, serial = null) {
  const part = serial ? serial(e) : null;
  if (part) return part;
  const title = realTitle(e.title);
  if (title) return title;
  return e.episode_number != null ? `Episode ${e.episode_number}` : 'Untitled episode';
}

/** Broadcast rows: "February 24, 1974 · Columbia Broadcasting System · original". */
export function airingRows(airings) {
  return (airings || []).map((a) => ({
    date: formatDate(a.date, 'day'),
    datetime: isoDate(a.date),
    time: a.time ? `${String(a.time).slice(0, 5)}${a.time_zone ? ` ${a.time_zone}` : ''}` : '',
    network: a.network || '',
    station: a.station || '',
    type: a.type || '',
    feed: a.feed && a.feed !== 'unspecified' ? a.feed : '',
    asAired: a.title_as_aired || '',
    notes: a.notes || '',
  }));
}

export async function buildEpisodePages({ siteImages, assets, now = new Date(), only = null }) {
  const db = await data();
  const [cards, people, genres] = [await withShowCards(await db.shows()), await db.people(), await db.genres()];
  const personSlug = new Map(people.map((p) => [p.id, p.slug]));
  const genreSlug = new Map(genres.map((g) => [g.name.toLowerCase(), g.slug]));
  const pages = [];

  for (const card of cards) {
    if (only && !only.includes(card.slug)) continue;
    const tabs = await genreTabs(card.genre);
    const episodes = await db.showEpisodeDetails(card.slug);
    const plays = playIndex(db.showPlays ? await db.showPlays(card.slug) : { episodes: [], meta: {} });
    const streams = db.showStreams ? await db.showStreams(card.slug) : new Set();
    const serial = serialTitles(episodes);
    const characterHref = await characterLinks({ db, card, episodes, people });
    const inSerial = await serialIndex(card, episodes);
    episodes.forEach((e, i) => { e._prev = episodes[i - 1] || null; e._next = episodes[i + 1] || null; });
    for (const e of episodes) {
      pages.push(await buildEpisodePage({ e, card, serial, inSerial, personSlug, characterHref, genreSlug, plays: plays.byId.get(e.episode_id), streams, tabs, siteImages, assets, now }));
    }
  }
  return pages;
}

/**
 * Where an episode's characters link: the show's Characters page (or a main character's own page)
 * when the show has one; otherwise nowhere.
 */
async function characterLinks({ db, card, episodes, people }) {
  const feature = await loadFeature(card);
  if (feature?.layout !== 'adventure' || !feature.sections?.characters) return () => null;
  const records = new Map(episodes.map((d) => [d.episode_id, d]));
  const serials = serialsOf(card, episodes);
  const chars = characterIndexFrom({ records, card, show: await db.showDetail(card.slug), serials, people });
  const main = new Set(mainCharacters(chars, serials, episodes.length).map((c) => c.id));
  return characterLinker({ card, feature, chars, main });
}

/**
 * The serial of each episode, by episode id: its title, its picture where the show has pictures of its serials, and where
 * its episodes are listed: its own page, or the show's episode list filtered to it (js/listings.js reads `find`).
 */
async function serialIndex(card, episodes) {
  const index = new Map();
  const serials = serialsOf(card, episodes);
  if (!serials.length) return index;
  const art = await serialArt(card.slug, card.genre, 'cover');
  const stories = (await loadFeature(card))?.sections?.stories;
  for (const [i, s] of serials.entries()) {
    const name = s.title.replace(/\s*\([^()]*\)$/, '');   // titles in the list leave out a note on the run
    const href = stories ? s.href : `/shows/${card.slug}/episodes/?find=${encodeURIComponent(name)}`;
    for (const e of s.parts) index.set(e.id, { title: s.title, href, img: art.get(i + 1) || null, stories: stories?.title || null });
  }
  return index;
}

async function buildEpisodePage({ e, card, serial, inSerial, personSlug, characterHref = () => null, genreSlug, plays = null, streams = new Set(), tabs, siteImages, assets, now }) {
  const show = card;
  const ref = (x) => ({ number: x.episode_number, title: x.title, id: x.episode_id });
  const urlPath = episodePath(show.slug, ref(e));
  const label = episodeLabel(e, serial);
  const arc = inSerial.get(e.episode_id) || null;
  const cover = arc?.img ? { img: arc.img, alt: arc.title, href: arc.href } : { img: show.img, alt: show.alt, href: `/shows/${show.slug}/` };
  const art = await episodeArt({ showSlug: show.slug, genreSlug: show.genre, pagePath: urlPath, images: e.images });
  const aired = formatDate(e.released, e.released_precision || 'day');
  const year = e.released ? String(e.released).slice(0, 4) : '';
  const synopsis = paragraphs(e.synopsis || '');
  const person = (p) => ({ ...p, slug: personSlug.get(p.person_id) || null });

  // Characters in this episode: who they are here (the episode's note), who played them;
  // named characters link to the show's Characters page when it has one. Appearances first.
  const characters = (e.characters || [])
    .map((c) => {
      const name = c.character_name || c.name;
      return {
        name: c.name || name,
        named: isNamedCharacter(name),
        href: isNamedCharacter(name) ? characterHref(c.character_id) : null,
        note: c.notes || '',
        mentioned: c.appearance === 'mentioned',
        playedBy: (c.played_by || []).map((p) => ({ name: p.name, slug: personSlug.get(p.person_id) || null })),
      };
    })
    .sort((a, b) => (a.mentioned - b.mentioned) || (b.named - a.named));

  // Announcers, hosts and narrators are listed with the crew on every page (lib/roles.js).
  const cast = (e.cast || []).filter((c) => isCast(c.role, true)).map((c) => ({
    ...person(c),
    // The characters they play, linked to the character's own page where there is one.
    characters: (c.characters || []).filter((ch) => ch.name).map((ch) => ({ name: ch.name, href: characterHref(ch.character_id, { pageOnly: true }) })),
  }));
  const crew = [...(e.crew || []), ...(e.cast || []).filter((c) => !isCast(c.role, true))].map(person);
  const remake = (x) => x && ({ label: episodeLabel(x, serial), number: x.episode_number, date: formatDate(x.released, 'day'), href: episodePath(show.slug, ref(x)) });

  // One broadcast can be an episode of more than one show (The War of the Worlds = Mercury Theatre #17).
  // The owning show's page is the canonical one.
  const shared = sharedLinks(e);

  const facts = [
    e.episode_number != null && { label: 'Episode', value: `No. ${e.episode_number}` },
    shared.home && { label: 'Also', value: `${shared.home.show} No. ${shared.home.number}`, href: shared.home.href },
    ...shared.presentedAs.map((p) => ({ label: 'Also', value: `${p.show}${p.number != null ? ` No. ${p.number}` : ''}`, href: p.showHref })),
    aired && { label: 'First aired', value: aired, datetime: isoDate(e.released, e.released_precision || 'day') },
    e.runtime_minutes && { label: 'Running time', value: `${e.runtime_minutes} minutes` },
    e.kind && e.kind !== 'Regular' && { label: 'Kind', value: e.kind },
    recordingLabel(e.recording_status) && { label: 'Recording', value: recordingLabel(e.recording_status) },
    episodePlayFact(plays, { showTitle: show.title, showSlug: show.slug }),
  ].filter(Boolean);

  const crumbs = [
    { label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' },
    { label: show.title, href: `/shows/${show.slug}/` },
    ...(arc?.stories ? [{ label: arc.stories, href: `/shows/${show.slug}/stories/` }, { label: arc.title, href: arc.href }] : []),
    { label },
  ];
  const fallback = [
    `${label}: ${e.episode_number != null ? `episode ${e.episode_number} of ` : ''}${show.title}`,
    aired ? `, first aired ${aired}` : '',
    cast.length ? `. With ${cast.slice(0, 3).map((c) => c.name).join(', ')}` : '',
    '.',
  ].join('');
  const description = fitDescription(e.synopsis || fallback);
  const thin = !e.synopsis && !cast.length && !crew.length && !characters.length;

  const context = {
    ...baseContext({ section: 'shows', images: siteImages, assets, now }),
    page: {
      title: fitTitle(
        `${label} — ${show.title}${year && !label.includes(`(${year})`) ? ` (${year})` : ''} | ${config.siteName}`,
        `${label} — ${show.title} | ${config.siteName}`,
        `${label} — ${show.title}`,
        label,
      ),
      description,
      canonical: absolute(shared.home ? shared.home.href : urlPath),
      ogImage: absolute(art ? art.og : cover.img ? cover.img.src : siteImages.heroOg),
      noindex: thin,
    },
    breadcrumb: crumbs,
    genreTabs: tabs,
    look: showLook(show),
    show: { slug: show.slug, title: show.title },
    cover,
    genre: show.genre,
    episode: {
      label,
      art,
      untitled: !realTitle(e.title),
      number: e.episode_number,
      aired,
      facts,
      ...episodePlayer({ episodeId: e.episode_id, survives: e.survives, streams }),
      synopsis,
      arc: e.arc ? { title: e.arc.title, part: e.arc.part, of: e.arc.parts_planned, href: arc?.href || null } : null,
      alternateTitles: (e.alternate_titles || []).map((t) => t.title).filter(Boolean),
      genres: (e.genres || []).map((g) => ({ name: g, slug: genreSlug.get(String(g).toLowerCase()) || null })),
      adaptations: (e.adaptations || []).map((a) => ({
        title: a.source_title, authors: a.authors, type: a.work_type, year: a.published_year, relation: a.relation || 'adapted',
      })),
      remakeOf: remake(e.remake_of),
      remakes: (e.remakes || []).map(remake),
      otherProductions: shared.others,
      cast,
      characters,
      crew,
      airings: airingRows(e.airings),
      recordings: (e.recordings || []).length,
      onHand: (e.recordings || []).some((r) => r.on_hand),
      sources: (e.sources || []).filter((s) => s.source || s.url),
      prev: e._prev ? { label: episodeLabel(e._prev, serial), number: realTitle(e._prev.title) ? e._prev.episode_number : null, href: episodePath(show.slug, ref(e._prev)) } : null,
      next: e._next ? { label: episodeLabel(e._next, serial), number: realTitle(e._next.title) ? e._next.episode_number : null, href: episodePath(show.slug, ref(e._next)) } : null,
    },
    jsonld: [breadcrumbLd(crumbs), episodeLd({ e, show, urlPath, label, cast, crew, description, art, plays })],
  };
  await renderPage('pages/episode.njk', urlPath, context);
  return { path: urlPath, noindex: thin, images: art ? [absolute(art.src)] : [] };
}

function episodeLd({ e, show, urlPath, label, cast, crew, description, art, plays = null }) {
  const counter = listenCounter(plays);
  const who = (p) => ({ '@type': 'Person', name: p.name, ...(p.slug ? { url: absolute(`/people/${p.slug}/`) } : {}) });
  const byRole = (re) => crew.filter((c) => re.test(c.role)).map(who);
  const writers = byRole(/writer|adapt|author/i);
  const directors = byRole(/director/i);
  return {
    '@context': 'https://schema.org',
    '@type': 'RadioEpisode',
    name: label,
    url: absolute(urlPath),
    description,
    ...(e.episode_number != null ? { episodeNumber: e.episode_number } : {}),
    ...(e.released ? { datePublished: String(e.released).slice(0, e.released_precision === 'year' ? 4 : e.released_precision === 'month' ? 7 : 10) } : {}),
    partOfSeries: { '@type': 'RadioSeries', name: show.title, url: absolute(`/shows/${show.slug}/`) },
    ...(art ? { image: { '@type': 'ImageObject', url: absolute(art.src), width: art.width, height: art.height, ...(art.alt ? { caption: art.alt } : {}), ...(art.credit ? { creditText: art.credit } : {}) } } : {}),
    ...(cast.length ? { actor: cast.map(who) } : {}),
    ...(writers.length ? { author: writers } : {}),
    ...(directors.length ? { director: directors } : {}),
    ...(counter ? { interactionStatistic: counter } : {}),
  };
}
