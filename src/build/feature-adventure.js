// Featured show pages, "adventure" layout (Adventures by Morse): a painted hero, a Featured
// panel that shows a different serial each day, and tiles to the show's own Stories,
// Cast and Writers pages:
//
//   /shows/<slug>/stories/          the serials, each with its first part's teaser
//   /shows/<slug>/stories/<serial>/  one serial: every part, in order, with synopses
//   /shows/<slug>/cast/             performers with portraits, episode counts, characters
//   /shows/<slug>/writers/          writers (and other crew) the same way
//
// Pictures come from feature.json, usually crop boxes on one painted mockup.
import { config } from '../config.js';
import { featureImage, streamWorks } from './feature.js';
import { portraitThumb } from '../images/people.js';
import { responsive } from '../images/pipeline.js';
import { findShowFolder } from '../lib/assets.js';
import path from 'node:path';
import { episodePath } from '../lib/episode-url.js';
import { serialTitles } from '../lib/episode-title.js';
import { localDate } from '../lib/daily-pick.js';
import { slugify } from '../lib/slug.js';
import { castGroups, creditLine, characterList, formatDate } from '../lib/show-text.js';
import { episodeArt } from '../images/episodes.js';
import { isWriter } from '../lib/roles.js';
import { episodeGroups as groupEpisodes } from '../lib/episode-groups.js';
import { isNamedCharacter } from '../lib/characters.js';
import { genreTabs } from './genres.js';
import { showLook } from '../lib/show-look.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd, collectionLd } from '../seo/jsonld.js';

const SECTIONS = ['stories', 'characters', 'cast', 'writers', 'crew'];

// Writers and Crew are separate (Walter, 2026-12-18): a show with a Writers section gets a Crew one too.
function sectionsOf(feature) {
  const sec = { ...(feature.sections || {}) };
  if (sec.writers && !sec.crew) sec.crew = { title: 'Crew', intro: '' };
  return sec;
}

/** The people pages (cast, writers, crew) an adventure-layout show builds itself. */
export function adventurePeoplePages(feature) {
  const sec = sectionsOf(feature);
  return new Set(['cast', 'writers', 'crew'].filter((k) => sec[k]));
}
const realTitle = (t) => (t && String(t).toLowerCase() !== 'unknown' ? String(t) : null);
// Titles and initials that end in a period without ending the sentence ("Dr. Hans Gunther").
const ABBREV = /(?:^|\s)(?:Dr|Mr|Mrs|Ms|Prof|Capt|Col|Gen|Lt|Sgt|St|Jr|Sr|Mt|No|vs|etc|[A-Z])\.$/;
export function firstSentence(text) {
  const t = String(text || '').trim();
  const re = /[.!?](?=\s|$)/g;
  let m;
  while ((m = re.exec(t))) {
    const upto = t.slice(0, m.index + 1);
    if (!ABBREV.test(upto)) return upto;
  }
  return t;
}
const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** The show's serials in broadcast order, each with its parts (episodes sorted by part). */
export function serialsOf(card, episodes) {
  const sorted = [...episodes].sort((a, b) => (a.episode_number ?? Infinity) - (b.episode_number ?? Infinity));
  const serials = [];
  const bySlug = new Map();
  for (const raw of sorted) {
    // List rows carry arc_title/arc_part; full records carry arc { title, part } and episode_id.
    const e = raw.arc_title ? raw : { ...raw, id: raw.id ?? raw.episode_id, arc_title: raw.arc?.title, arc_part: raw.arc?.part };
    if (!e.arc_title) continue;
    const slug = slugify(e.arc_title);
    if (!bySlug.has(slug)) {
      const s = { slug, title: e.arc_title, href: `/shows/${card.slug}/stories/${slug}/`, parts: [] };
      bySlug.set(slug, s);
      serials.push(s);
    }
    bySlug.get(slug).parts.push(e);
  }
  for (const s of serials) {
    s.parts.sort((a, b) => (a.arc_part ?? 0) - (b.arc_part ?? 0));
    s.first = s.parts[0];
    s.teaser = firstSentence(s.first?.synopsis);
    s.count = plural(s.parts.length, 'part', 'parts');
  }
  return serials;
}

/** The episode list has no synopses or characters: take them from the full records (fetched once per show). */
const detailCache = new Map();
async function details(db, slug) {
  if (!detailCache.has(slug)) {
    const map = new Map();
    for (const d of await db.showEpisodeDetails(slug)) map.set(d.episode_id ?? d.id, d);
    detailCache.set(slug, map);
  }
  return detailCache.get(slug);
}
async function withSynopses(db, slug, episodes) {
  const map = await details(db, slug);
  return episodes.map((e) => ({ ...e, synopsis: e.synopsis || map.get(e.id)?.synopsis || '' }));
}

/**
 * Named characters (walk-on roles left out), each with the episodes and serials they are in,
 * who played them, and the show's note on them. Sorted by how many episodes they appear in.
 * `records` maps episode id -> full episode record (with characters).
 */
export function characterIndexFrom({ records, card, show, serials, people }) {
  const notes = new Map((show.characters || []).map((c) => [c.character_id, c.description || '']));
  const leads = new Set((show.characters || []).filter((c) => c.is_main).map((c) => c.character_id));
  const slugOf = new Map(people.map((p) => [p.person_id ?? p.id, p.slug]));
  const serialOf = new Map();
  for (const s of serials) for (const e of s.parts) serialOf.set(e.id, s);
  const chars = new Map();
  for (const [id, d] of records) {
    const href = episodePath(card.slug, { number: d.episode_number, title: d.title, id });
    for (const c of d.characters || []) {
      const name = c.character_name || c.name;
      if (!c.character_id || !isNamedCharacter(name)) continue;
      if (!chars.has(c.character_id)) {
        chars.set(c.character_id, { id: c.character_id, name, anchor: `c${c.character_id}`, note: notes.get(c.character_id) || '', isMain: leads.has(c.character_id), episodes: new Map(), appears: 0, serials: new Map(), playedBy: new Map(), uncredited: 0 });
      }
      const x = chars.get(c.character_id);
      const s = serialOf.get(id);
      const players = (c.played_by || []).map((p) => ({ name: p.name, href: slugOf.get(p.person_id) ? `/people/${slugOf.get(p.person_id)}/` : null }));
      x.episodes.set(id, {
        id, number: d.episode_number, href, part: s ? (d.arc?.part ?? d.arc_part) : null, serial: s || null,
        title: s ? `${s.title}, Part ${d.arc?.part ?? d.arc_part}` : (d.title || `Episode ${d.episode_number}`),
        chapter: d.title && s && d.title.toLowerCase().replace(/^the /, '') !== s.title.toLowerCase().replace(/^the /, '') ? d.title : null,
        note: c.notes || '', mentioned: c.appearance === 'mentioned', playedBy: players,
      });
      if (c.appearance !== 'mentioned') x.appears++;
      if (c.appearance !== 'mentioned' && !players.length) x.uncredited++;   // in it, but no actor credited
      if (s) x.serials.set(s.slug, s);
      for (const p of players) {
        const cur = x.playedBy.get(p.name) || { ...p, count: 0 };
        cur.count++;
        x.playedBy.set(p.name, cur);
      }
    }
  }
  return [...chars.values()]
    .map((x) => {
      const eps = [...x.episodes.values()].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
      // Appearances by serial: "The City of the Dead: Parts 1 · 2 · 7", or the whole serial.
      const bySerial = [...x.serials.values()].map((s) => {
        const parts = eps.filter((e) => e.serial?.slug === s.slug);
        return { title: s.title, href: s.href, slug: s.slug, whole: parts.length === s.parts.length, total: s.parts.length, parts };
      }).sort((a, b) => (a.parts[0]?.number ?? 0) - (b.parts[0]?.number ?? 0));
      const loose = eps.filter((e) => !e.serial);
      return {
        id: x.id, name: x.name, anchor: x.anchor, note: x.note, slug: slugify(x.name),
        count: eps.length, mentionedOnly: x.appears === 0,
        line: plural(eps.length, 'episode', 'episodes'),
        serials: bySerial, loose, episodes: eps,
        playedBy: [...x.playedBy.values()].sort((a, b) => b.count - a.count),
        uncredited: x.uncredited,
        mentioned: eps.filter((e) => e.mentioned).length,   // named, but not heard
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export async function characterIndex({ db, card, show, serials, people }) {
  return characterIndexFrom({ records: await details(db, card.slug), card, show, serials, people });
}

/**
 * Character portraits for a show, by character id: { large, small } responsive sets, made from the
 * masters in the show's characters folder. Only publishable images; a missing master is skipped.
 */
export async function characterPortraits(db, card) {
  const folder = await findShowFolder(config.paths.assetsMaster, card.slug, card.genre);
  const out = new Map();
  if (!folder) return out;
  for (const p of await db.showCharacterPortraits(card.slug)) {
    if (!p.may_publish) continue;
    const src = path.join(folder, 'characters', p.file_name);
    const base = p.file_name.replace(/_[0-9a-f-]{36}\.webp$/, '');
    const rel = path.join('shows', card.slug, 'characters');
    try {
      out.set(p.character_id, {
        large: { ...(await responsive(src, rel, base, [400, 800], '(max-width: 1100px) 28vw, 340px')), alt: `${p.name}, as pictured for ${card.title || card.slug}` },
        small: { ...(await responsive(src, rel, `${base}-thumb`, [96, 192], '96px')), alt: '' },
        credit: p.credit || null,
      });
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      console.warn(`  character portrait missing: ${src}`);
    }
  }
  return out;
}

/**
 * Where a character's name should link, or null (walk-on roles, shows without a Characters page).
 * Main characters go to their own page, the rest to their entry on the Characters page; with
 * `pageOnly`, only characters with a page of their own link.
 */
export function characterLinker({ card, feature, chars, main }) {
  if (feature?.layout !== 'adventure' || !feature.sections?.characters) return () => null;
  const base = `/shows/${card.slug}/characters/`;
  const byId = new Map(chars.map((c) => [c.id, c]));
  return (characterId, { pageOnly = false } = {}) => {
    const c = byId.get(characterId);
    if (!c) return null;
    if (main.has(c.id)) return `${base}${c.slug}/`;
    return pageOnly ? null : `${base}#${c.anchor}`;
  };
}

/**
 * Character pages by name, for cast lists that carry names only (the show page's Cast section):
 * name -> the main character's own page. Empty for shows without character pages.
 */
export async function characterPagesByName({ db, card, feature, show, episodes, people }) {
  const out = new Map();
  if (feature?.layout !== 'adventure' || !feature.sections?.characters) return out;
  const serials = serialsOf(card, episodes);
  const chars = await characterIndex({ db, card, show, serials, people });
  for (const c of mainCharacters(chars, serials, episodes.length)) out.set(c.name, `/shows/${card.slug}/characters/${c.slug}/`);
  return out;
}

/**
 * Main characters: those the database marks as main (crv.show_character.is_main), then anyone in at
 * least half the serials (or a quarter of the episodes, for shows without serials). Six at most.
 * Each carries its description from the database as `text`.
 */
export function mainCharacters(chars, serials, episodeCount) {
  const first = chars.filter((c) => c.isMain);
  const rest = chars.filter((c) => !c.isMain
    && (serials.length > 1 ? c.serials.length >= serials.length / 2 : c.count >= episodeCount / 4));
  return [...first, ...rest].slice(0, 6).map((c) => ({ ...c, text: c.note || '' }));
}

/** Day number in the site's time zone, for the daily rotation. */
function dayNumber(now) {
  return Math.floor(Date.parse(`${localDate(config.home.timezone, now)}T00:00:00Z`) / 86400000);
}

async function people(db, card) {
  const { performers, crew } = castGroups(await db.showPeople(card.slug));
  const withThumbs = async (list) => {
    const out = [];
    for (const p of list) out.push({ ...p, thumb: await portraitThumb(p), line: creditLine(p), as: characterList(p.characters) });
    return out;
  };
  return {
    performers: await withThumbs(performers),
    crew: await Promise.all(crew.map(async (g) => ({ role: g.role, people: await withThumbs(g.people) }))),
  };
}

/** The header summary: the show record's (crv.show.summary), else null. */
export function headerSummary(show, feature) {
  if (typeof show?.summary === 'string' && show.summary.trim()) return show.summary.trim();
  return null;
}

/**
 * The featured episode for a show without serials: a different titled, surviving episode each day.
 * Each episode's own art (its primary image); else the picture feature.json gives for that episode
 * number (featured.images); else none.
 */
export function featuredPool(episodes) {
  return [...episodes]
    .filter((e) => realTitle(e.title) && e.survives !== false && e.kind !== 'Rehearsal')
    .sort((a, b) => (a.episode_number ?? Infinity) - (b.episode_number ?? Infinity));
}

async function featuredEpisode({ feature, card, episodes, db, now }) {
  const pool = featuredPool(episodes);
  if (!pool.length) return null;
  const e = pool[dayNumber(now) % pool.length];
  const href = episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.id });
  const record = (await details(db, card.slug)).get(e.id);
  const spec = feature.featured || {};
  const panel = spec.panel ? await featurePanel(feature, card.slug, spec.panel) : null;
  const sizes = feature.board ? '(max-width: 900px) 28vw, 340px' : panel ? '(max-width: 900px) 42vw, 24vw' : '(max-width: 1100px) 20vw, 300px';
  // The episode's own art; else the picture feature.json gives for its number; else the stand-in.
  let image = await episodeArt({ showSlug: card.slug, genreSlug: card.genre, pagePath: href, images: record?.images });
  if (image) image = { ...image, sizes };
  else if (spec.images?.[String(e.episode_number)]) image = await featureImage(feature, card.slug, spec.images[String(e.episode_number)], `featured-${e.episode_number}`, [317, 634], sizes);
  else if (spec.fallback) image = await featureImage(feature, card.slug, spec.fallback, 'featured-fallback', [400, 800], sizes);
  const playable = spec.player !== false && (await streamWorks(e.id));
  return {
    label: spec.label || 'Featured Episode',
    title: realTitle(e.title),
    href,
    teaser: firstSentence(e.synopsis),
    count: formatDate(e.released, e.released_precision || 'day'),
    date: formatDate(e.released, e.released_precision || 'day'),
    part1: null,
    image,
    panel,
    player: playable ? { episodeId: e.id, apiUrl: config.player.apiUrl, key: config.player.key } : null,
  };
}

const pct = (n, of) => `${+(100 * n / of).toFixed(3)}%`;

/**
 * A featured-episode panel painted by Walter: the art, plus where its picture window is.
 * `window` is the window's four corners [[x, y] x4: top-left, top-right, bottom-right, bottom-left]
 * in art pixels. The episode picture goes behind the art, turned to the frame's angle and a little
 * larger than the window so it runs under the frame; it shows through the art's transparent window.
 * The link over it is limited to the window (CSS clip-path). The art itself is never changed.
 */
export function panelGeometry(window, width, height) {
  const [tl, tr, br, bl] = window;
  const angle = Math.atan2(tr[1] - tl[1], tr[0] - tl[0]) * 180 / Math.PI;
  const w = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]);
  const h = Math.hypot(bl[0] - tl[0], bl[1] - tl[1]);
  const cx = (tl[0] + tr[0] + br[0] + bl[0]) / 4;
  const cy = (tl[1] + tr[1] + br[1] + bl[1]) / 4;
  const slack = 1.06;   // runs under the frame, so no gap shows at the window's edges
  return {
    clip: `polygon(${window.map(([x, y]) => `${pct(x, width)} ${pct(y, height)}`).join(', ')})`,
    left: pct(cx, width), top: pct(cy, height),
    width: pct(w * slack, width), ratio: `${Math.round(w)} / ${Math.round(h)}`,
    angle: +angle.toFixed(2),
  };
}

async function featurePanel(feature, slug, spec) {
  const art = await featureImage(feature, slug, { file: spec.file, alt: '' }, 'featured-panel', [987, 1974], '(max-width: 900px) 100vw, 54vw');
  if (!art) return null;
  // Window corners are in the art's own pixels (spec.size), not the published copy's.
  const [w, h] = spec.size || [art.width, art.height];
  return { art, aspect: `${w} / ${h}`, ...panelGeometry(spec.window, w, h) };
}

/**
 * The board: one painted panel holding both the featured episode and the section cards (Bold Venture).
 * feature.json board: { file, size: [w, h], window: corners of the transparent picture window,
 * text: [left, top, width, height] where the title, date and player go, links: as for the tray }.
 */
async function featureBoard(feature, slug, sec, counts) {
  const spec = feature.board;
  if (!spec?.file) return null;
  const art = await featureImage(feature, slug, { file: spec.file, alt: '' }, 'board', [804, 1607], '(max-width: 900px) 100vw, 1240px');
  if (!art) return null;
  const [W, H] = spec.size || [art.width, art.height];
  const [tl, tt, tw, th] = spec.text;
  return {
    art,
    aspect: `${W} / ${H}`,
    ...panelGeometry(spec.window, W, H),
    text: { left: pct(tl, W), top: pct(tt, H), width: pct(tw, W), height: pct(th, H) },
    links: trayLinks(spec.links, sec, counts, slug, W, H),
  };
}

function trayLinks(links, sec, counts, slug, W, H) {
  return Object.entries(links || {}).filter(([key]) => sec[key]).map(([key, c]) => ({
    key,
    label: sec[key].title,
    count: counts[key],
    href: `/shows/${slug}/${key}/`,
    left: pct(c.center[0] - c.size[0] / 2, W), top: pct(c.center[1] - c.size[1] / 2, H),
    width: pct(c.size[0], W), height: pct(c.size[1], H),
    rotate: c.rotate || 0,
  }));
}

/**
 * The tray: one picture with a link on each card. `links` maps a section key to its card:
 * { center: [x, y], size: [w, h], rotate } in art pixels.
 */
async function featureTray(feature, slug, sec, counts) {
  const spec = feature.tray;
  if (!spec?.file) return null;
  const art = await featureImage(feature, slug, { file: spec.file, alt: '' }, 'tray', [563, 1126], '(max-width: 900px) 100vw, 46vw');
  if (!art) return null;
  const [W, H] = spec.size || [art.width, art.height];
  const links = trayLinks(spec.links, sec, counts, slug, W, H);
  return { art, aspect: `${W} / ${H}`, alt: spec.alt || '', links };
}

/** Context for the adventure-layout show page. */
export async function adventureContext({ feature, card, episodes: list, db, now }) {
  const slug = card.slug;
  const episodes = await withSynopses(db, slug, list);
  const serials = serialsOf(card, episodes);
  const { performers, crew } = await people(db, card);
  const writers = crew.filter((g) => isWriter(g.role)).reduce((n, g) => n + g.people.length, 0);
  const crewCount = crew.filter((g) => !isWriter(g.role)).reduce((n, g) => n + g.people.length, 0);
  const sec = sectionsOf(feature);
  const show = await db.showDetail(slug);
  const allPeople = await db.showPeople(slug);
  const chars = await characterIndex({ db, card, show, serials, people: allPeople });
  const portraits = await characterPortraits(db, card);
  const serial = serialTitles(episodes);

  let featured = null;
  if (serials.length) {
    const s = serials[dayNumber(now) % serials.length];
    const part1 = s.first;
    const playable = feature.featured?.player !== false && part1 && (await streamWorks(part1.id));
    featured = {
      label: feature.featured?.label || 'Featured Episode',
      title: s.title,
      href: s.href,
      teaser: s.teaser,
      count: s.count,
      part1: part1 && {
        title: realTitle(part1.title) || `Part ${part1.arc_part}`,
        href: episodePath(slug, { number: part1.episode_number, title: part1.title, id: part1.id }),
      },
      image: await featureImage(feature, slug, feature.featured?.image, 'featured', [317, 634], '(max-width: 1100px) 20vw, 300px'),
      player: playable ? { episodeId: part1.id, apiUrl: config.player.apiUrl, key: config.player.key } : null,
    };
  } else {
    featured = await featuredEpisode({ feature, card, episodes, db, now });
  }

  const counts = { characters: plural(chars.length, 'character', 'characters'), stories: serials.length ? plural(serials.length, 'serial', 'serials') : plural(episodes.length, 'episode', 'episodes'), cast: plural(performers.length, 'performer', 'performers'), writers: plural(writers, 'writer', 'writers'), crew: plural(crewCount, 'crew member', 'crew') };
  const board = await featureBoard(feature, slug, sec, counts);
  const tray = board ? null : await featureTray(feature, slug, sec, counts);
  const tiles = [];
  for (const key of tray || board ? [] : SECTIONS) {
    if (!sec[key]?.image) continue;   // tiles need a picture; the rest are reached from the section bar
    tiles.push({
      key,
      label: sec[key].title,
      count: counts[key],
      href: `/shows/${slug}/${key}/`,
      image: await featureImage(feature, slug, sec[key].image, `tile-${key}`, [284, 568], '(max-width: 1100px) 18vw, 270px'),
    });
  }

  // Every episode, grouped under its serial: the shared layout (src/lib/episode-groups.js).
  const serialHref = (title) => serials.find((x) => x.title === title)?.href || null;
  const episodeGroups = groupEpisodes(episodes, { hrefOf: (e) => episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }), serialHref });

  return {
    layout: 'adventure',
    theme: feature.theme || 'jungle',
    // Written for the space beside the header art; the full description then stays whole below.
    // The show record's summary (crv.show.summary).
    summary: headerSummary(show, feature),
    episodeGroups,
    characters: {
      main: mainCharacters(chars, serials, episodes.length)
        .map((c) => ({ ...c, portrait: portraits.get(c.id) || null, href: sec.characters ? `/shows/${slug}/characters/${c.slug}/` : null })),
      total: chars.length,
      href: sec.characters ? `/shows/${slug}/characters/` : null,
    },
    hero: await featureImage(feature, slug, feature.hero, 'hero', [560, 1120], '(max-width: 1100px) 46vw, 560px'),
    featured,
    tiles,
    tray,
    board,
  };
}

/** Stories, one page per serial, Cast and Writers. */
export async function buildAdventurePages({ feature, card, show, episodes: list, db, siteImages, assets, now }) {
  const slug = card.slug;
  const episodes = await withSynopses(db, slug, list);
  const sec = sectionsOf(feature);
  const serials = serialsOf(card, episodes);
  const serial = serialTitles(episodes);
  const { performers, crew } = await people(db, card);
  const portraits = await characterPortraits(db, card);
  const chars = (await characterIndex({ db, card, show, serials, people: await db.showPeople(slug) }))
    .map((c) => ({ ...c, portrait: portraits.get(c.id) || null }));
  const main = new Set(mainCharacters(chars, serials, episodes.length).map((c) => c.id));
  const showCrumb = { label: show.title, href: `/shows/${slug}/` };
  const pages = [];
  const tileImage = (key) => featureImage(feature, slug, sec[key]?.image, `tile-${key}`, [284, 568], '(max-width: 1100px) 22vw, 300px');

  const page = async ({ urlPath, crumbs, title, description, heading, intro, key, body, ld, image: own = null }) => {
    const image = own || await tileImage(key);
    const context = {
      ...baseContext({ section: 'shows', images: siteImages, assets, now }),
      page: {
        title, description: fitDescription(description), canonical: absolute(urlPath),
        ogImage: absolute(image ? image.src : siteImages.heroOg),
        bodyClass: `page-show-section theme-noir theme-${feature.theme || 'jungle'}`,
      },
      breadcrumb: crumbs,
      genreTabs: await genreTabs(card.genre),
      look: showLook(card),
      show: { slug, title: show.title },
      section: { key, heading, intro, image, ...body },
      sections: SECTIONS.filter((k) => sec[k]).map((k) => ({ key: k, label: sec[k].title, href: `/shows/${slug}/${k}/`, current: k === key })),
      jsonld: [breadcrumbLd(crumbs), ...(ld ? [ld] : [])],
    };
    await renderPage('pages/show-adventure-section.njk', urlPath, context);
    pages.push({ path: urlPath, images: image ? [absolute(image.src)] : [] });
  };

  // ---- Stories, and a page per serial ----
  if (sec.stories) {
    const urlPath = `/shows/${slug}/stories/`;
    const storyCards = serials.length
      ? serials.map((s) => ({ title: s.title, href: s.href, count: s.count, teaser: s.teaser }))
      : [...episodes].sort((a, b) => (a.episode_number ?? Infinity) - (b.episode_number ?? Infinity)).map((e) => ({
        title: realTitle(e.title) || `Episode ${e.episode_number}`,
        href: episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }),
        count: formatDate(e.released, e.released_precision || 'day'),
        teaser: firstSentence(e.synopsis),
      }));
    await page({
      urlPath, key: 'stories',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.stories.title }],
      title: serials.length
        ? fitTitle(`${show.title} Stories — All ${serials.length} Serials | ${config.siteName}`, `${show.title} Stories | ${config.siteName}`, `${show.title} Stories`)
        : fitTitle(`${show.title} Stories — All ${episodes.length} Episodes | ${config.siteName}`, `${show.title} Stories | ${config.siteName}`, `${show.title} Stories`),
      description: serials.length
        ? `${show.title}: ${plural(serials.length, 'serial', 'serials')}, ${plural(episodes.length, 'episode', 'episodes')}. ${sec.stories.intro || ''}`
        : `${show.title}: ${plural(episodes.length, 'episode', 'episodes')}. ${sec.stories.intro || ''}`,
      heading: `${show.title}: ${sec.stories.title}`, intro: sec.stories.intro || '',
      // A show without serials lists its episodes here, in the same cards.
      body: { kind: 'stories', serials: storyCards },
      ld: collectionLd({ name: `${show.title}: ${sec.stories.title}`, description: sec.stories.intro || '', url: absolute(urlPath), items: storyCards.map((s) => ({ url: s.href, name: s.title })) }),
    });
    for (const [i, s] of serials.entries()) {
      const parts = s.parts.map((e) => ({
        part: e.arc_part,
        chapter: realTitle(e.title) && realTitle(e.title).toLowerCase().replace(/^the /, '') !== s.title.toLowerCase().replace(/^the /, '') ? e.title : null,
        title: serial(e) || realTitle(e.title) || `Part ${e.arc_part}`,
        href: episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }),
        number: e.episode_number,
        synopsis: e.synopsis || '',
      }));
      await page({
        urlPath: s.href, key: 'stories',
        crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.stories.title, href: `/shows/${slug}/stories/` }, { label: s.title }],
        title: fitTitle(`${s.title} — ${show.title} Serial in ${s.parts.length} Parts | ${config.siteName}`, `${s.title} — ${show.title} | ${config.siteName}`, `${s.title} — ${show.title}`),
        description: `${s.title}, ${article(show.title)} ${show.title} serial in ${s.parts.length} parts. ${s.teaser}`,
        heading: s.title, intro: `${cap(article(show.title))} ${show.title} serial in ${s.parts.length} parts.`,
        body: {
          kind: 'serial', parts,
          characters: chars.filter((c) => !main.has(c.id) && c.serials.some((x) => x.slug === s.slug)),
          charactersHref: sec.characters ? `/shows/${slug}/characters/` : null,
          prev: serials[i - 1] ? { title: serials[i - 1].title, href: serials[i - 1].href } : null,
          next: serials[i + 1] ? { title: serials[i + 1].title, href: serials[i + 1].href } : null,
        },
        ld: collectionLd({ name: `${s.title} (${show.title})`, description: s.teaser, url: absolute(s.href), items: parts.map((p) => ({ url: p.href, name: p.title })) }),
      });
    }
  }

  // ---- Characters: the main ones first, then everyone named, by serial of first appearance ----
  if (sec.characters) {
    const urlPath = `/shows/${slug}/characters/`;
    // Each character's episodes, by serial, in the show page's layout (only the parts they are in).
    const withGroups = (c) => {
      const ids = new Set(c.episodes.map((e) => e.id));
      return {
        ...c,
        episodeGroups: groupEpisodes(episodes.filter((e) => ids.has(e.id)), {
          all: episodes, serialHref: (t) => serials.find((x) => x.title === t)?.href || null,
          hrefOf: (e) => episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }),
        }),
      };
    };
    const mainList = chars.filter((c) => main.has(c.id)).map((c) => withGroups({ ...c, text: c.note || '', href: `${urlPath}${c.slug}/` }));
    const rest = chars.filter((c) => !main.has(c.id)).map(withGroups);
    const groups = serials.map((x) => ({
      title: x.title, href: x.href,
      characters: rest.filter((c) => c.serials[0]?.slug === x.slug).sort((a, b) => a.name.localeCompare(b.name)),
    })).filter((g) => g.characters.length);
    const loose = rest.filter((c) => !c.serials.length);
    if (loose.length) groups.push({ title: 'Other episodes', href: null, characters: loose });
    await page({
      urlPath, key: 'characters',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.characters.title }],
      title: fitTitle(`${show.title} Characters — ${mainList.map((c) => c.name).join(', ')} and More | ${config.siteName}`, `${show.title} Characters | ${config.siteName}`, `${show.title} Characters`),
      description: `The characters of ${show.title}: ${mainList.map((c) => c.name).join(' and ')}, and ${plural(rest.length, 'other named character', 'other named characters')} across ${plural(serials.length, 'serial', 'serials')}.`,
      heading: `${show.title}: ${sec.characters.title}`, intro: sec.characters.intro || '',
      body: { kind: 'characters', main: mainList, groups },
    });

    // A page for each main character: who played them, and every episode they are in.
    for (const c of mainList) {
      const inEpisode = new Set(c.episodes.map((e) => e.id));
      const players = c.playedBy.map((p) => `${p.name} (${p.count})`).join(', ');
      await page({
        urlPath: c.href, key: 'characters',
        crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.characters.title, href: urlPath }, { label: c.name }],
        title: fitTitle(`${c.name} — ${show.title} Character, ${c.line} | ${config.siteName}`, `${c.name} — ${show.title} | ${config.siteName}`, `${c.name} — ${show.title}`),
        description: `${c.name} in ${show.title}: ${c.text || ''} Played by ${players || 'an uncredited actor'}; ${c.line} across ${plural(c.serials.length, 'serial', 'serials')}.`,
        heading: c.name, intro: c.text,
        image: c.portrait?.large || null,
        body: {
          kind: 'character', character: c, charactersHref: urlPath, credit: c.portrait?.credit || null,
          // Only the episodes they are in, by serial, in the show page's layout.
          groups: groupEpisodes(episodes.filter((e) => inEpisode.has(e.id)), {
            all: episodes, serialHref: (t) => serials.find((x) => x.title === t)?.href || null,
            hrefOf: (e) => episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }),
          }),
        },
        ld: {
          '@context': 'https://schema.org', '@type': 'ItemList', name: `${c.name} (${show.title}): episodes`,
          url: absolute(c.href),
          itemListElement: c.episodes.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(e.href), name: e.title })),
        },
      });
    }
  }

  // ---- Cast ----
  if (sec.cast) {
    await page({
      urlPath: `/shows/${slug}/cast/`, key: 'cast',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.cast.title }],
      title: fitTitle(`${show.title} Cast — Actors and Characters | ${config.siteName}`, `${show.title} Cast | ${config.siteName}`, `${show.title} Cast`),
      description: `The cast of ${show.title}: ${performers.slice(0, 6).map((p) => p.name).join(', ')}. ${sec.cast.intro || ''}`,
      heading: `${show.title}: ${sec.cast.title}`, intro: sec.cast.intro || '',
      body: { kind: 'people', groups: performers.length ? [{ role: null, people: performers }] : [] },
    });
  }

  // ---- Writers, then Crew (everyone else behind the microphone) ----
  const writerGroups = crew.filter((g) => isWriter(g.role));
  const crewGroups = crew.filter((g) => !isWriter(g.role));
  if (sec.writers) {
    const names = writerGroups.flatMap((g) => g.people.map((p) => p.name));
    await page({
      urlPath: `/shows/${slug}/writers/`, key: 'writers',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.writers.title }],
      title: fitTitle(`${show.title} Writers | ${config.siteName}`, `${show.title} Writers`),
      description: `Who wrote ${show.title}: ${[...new Set(names)].join(', ') || 'none recorded yet'}. ${sec.writers.intro || ''}`,
      heading: `${show.title}: ${sec.writers.title}`, intro: sec.writers.intro || '',
      body: { kind: 'people', groups: writerGroups },
    });
  }
  if (sec.crew) {
    const names = crewGroups.flatMap((g) => g.people.map((p) => p.name));
    await page({
      urlPath: `/shows/${slug}/crew/`, key: 'crew',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.crew.title }],
      title: fitTitle(`${show.title} Crew — Directors, Producers, Music | ${config.siteName}`, `${show.title} Crew | ${config.siteName}`, `${show.title} Crew`),
      description: `The crew of ${show.title}: ${[...new Set(names)].join(', ') || 'none recorded yet'}. ${sec.crew.intro || ''}`,
      heading: `${show.title}: ${sec.crew.title}`, intro: sec.crew.intro || '',
      body: { kind: 'people', groups: crewGroups },
    });
  }
  return pages;
}
