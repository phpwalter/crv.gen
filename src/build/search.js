// Search: /assets/search.json (every show and episode) and /assets/search-people.json (every actor and character),
// read by static/js/search.js, and the /search/ page.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { episodeSlug } from '../lib/episode-url.js';
import { withShowCards } from './cards.js';
import { genreTabs } from './genres.js';
import { loadFeature } from './feature.js';
import { characterIndex, characterPortraits, serialsOf } from './feature-adventure.js';
import { isNamedCharacter } from '../lib/characters.js';

const smallest = (img) => (img ? img.srcset.split(' ')[0] : '');
/** First airing as a number, as far as it is known: 19410128, 194101, 1941, or 0. */
const aired = (ep) => (ep.released ? Number(String(ep.released).slice(0, { year: 4, month: 7 }[ep.released_precision] || 10).replaceAll('-', '')) : 0);

/** Compact rows: shows [slug, title, genre name, years, stock label, stock kind, picture]; episodes [show index, title, URL slug, first airing, 1 = on file]. */
export function searchIndex(shows, episodesOf, genreName = new Map()) {
  const s = shows.map((x) => [x.slug, x.title, genreName.get(x.genre) || '', x.years, x.stock.label, x.stock.kind, smallest(x.img || x.scene)]);
  const e = shows.flatMap((x, i) => (episodesOf.get(x.slug) || [])
    .filter((ep) => ep.title && ep.title.toLowerCase() !== 'unknown')
    .map((ep) => [i, ep.title, episodeSlug({ number: ep.episode_number, title: ep.title, id: ep.id }), aired(ep), ep.on_hand ? 1 : 0]));
  return { s, e };
}

/**
 * Compact rows for the actor and character searches; a show is its index in searchIndex().s.
 * a: performers [slug, name, show indexes, most episodes first, 1 = has a portrait]; c: characters [show index, name, id on the
 * show's Characters page, or 0 when they have no entry there, picture, who played them].
 * `peopleOf`: show slug -> /shows/{slug}/people rows. `charactersOf`: show slug -> [{ id, name, picture }].
 */
export function peopleIndex(shows, peopleOf, charactersOf) {
  const actors = new Map();
  shows.forEach((x, i) => (peopleOf.get(x.slug) || []).filter((p) => p.role?.performer && p.slug).forEach((p) => {
    if (!actors.has(p.slug)) actors.set(p.slug, { name: p.name, shows: new Map(), portrait: p.portrait && p.folder ? 1 : 0 });
    const own = actors.get(p.slug).shows;
    own.set(i, Math.max(own.get(i) || 0, p.episodes || 0));
  }));
  return {
    a: [...actors].map(([slug, x]) => [slug, x.name, [...x.shows].sort((p, q) => q[1] - p[1] || p[0] - q[0]).map(([i]) => i), x.portrait]),
    c: shows.flatMap((x, i) => (charactersOf.get(x.slug) || []).map((c) => [i, c.name, c.id, c.picture || '', playersOf(peopleOf.get(x.slug), c.name)])),
  };
}

/** The two performers who played a character most, by the show's cast list: "A, B". */
function playersOf(people, name) {
  const key = name.toLowerCase();
  return (people || []).filter((p) => p.role?.performer && (p.characters || []).some((c) => c?.toLowerCase() === key))
    .sort((p, q) => (q.episodes || 0) - (p.episodes || 0)).slice(0, 2).map((p) => p.name).join(', ');
}

/** A show's characters for the search. The adventure layout lists only named characters heard in an episode. */
async function searchCharacters(db, card, show) {
  const named = (show.characters || []).filter((c) => c?.name);
  const portraits = named.length ? await characterPortraits(db, card) : new Map();
  const all = named.map((c) => ({ id: c.character_id, name: c.name, picture: smallest(portraits.get(c.character_id)?.small) }));
  if (!all.length || (await loadFeature(card))?.layout !== 'adventure') return all;
  const serials = serialsOf(card, await db.showEpisodes(card.slug));
  const listed = new Set((await characterIndex({ db, card, show, serials, people: await db.people() })).map((c) => c.id));
  return all.filter((c) => isNamedCharacter(c.name)).map((c) => ({ ...c, id: listed.has(c.id) ? c.id : 0 }));
}

export async function buildSearch({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const shows = (await withShowCards(await db.shows())).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const names = new Map((await db.genres()).map((g) => [g.slug, g.name]));
  const episodes = new Map();
  for (const s of shows) if (s.episodes?.logged) episodes.set(s.slug, await db.showEpisodes(s.slug));
  const index = searchIndex(shows, episodes, names);
  await fs.writeFile(path.join(config.paths.output, 'assets', 'search.json'), JSON.stringify(index), 'utf8');

  const people = new Map();
  const characters = new Map();
  for (const s of shows) {
    people.set(s.slug, await db.showPeople(s.slug));
    characters.set(s.slug, await searchCharacters(db, s, await db.showDetail(s.slug)));
  }
  const cast = peopleIndex(shows, people, characters);
  await fs.writeFile(path.join(config.paths.output, 'assets', 'search-people.json'), JSON.stringify(cast), 'utf8');

  await buildSearchPage({ siteImages, assets, now });
  return { shows: index.s.length, episodes: index.e.length, actors: cast.a.length, characters: cast.c.length };
}

export async function buildSearchPage({ siteImages, assets, now = new Date() }) {
  await renderPage('pages/search.njk', '/search/', {
    ...baseContext({ section: 'search', images: siteImages, assets, now }),
    look: 'gold',
    genreTabs: await genreTabs(),
    page: {
      title: `Search | ${config.siteName}`,
      description: 'Search the shows, episodes, actors and characters in the Classic Radio Vault.',
      canonical: absolute('/search/'),
      ogImage: absolute(siteImages.heroOg),
      noindex: true,
    },
  });
}
