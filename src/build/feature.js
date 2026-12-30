// Featured show pages: a show whose art folder has feature/feature.json gets its own
// dark page (hero, "N Years Ago Today" with a player, Browse the Archive tiles) and
// a page per category plus "All Episodes" (/shows/<slug>/episodes/).
//
// Art in feature/ is used unchanged; it is only resized (and, for the tiles, the picture
// half of each category banner is cut out at publish time — the master stays whole).
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { data } from '../data/index.js';
import { findShowFolder } from '../lib/assets.js';
import { responsive, croppedResponsive, size } from '../images/pipeline.js';
import { episodeArt } from '../images/episodes.js';
import { episodePath } from '../lib/episode-url.js';
import { formatDate, isoDate, recordingLabel } from '../lib/show-text.js';
import { localDate } from '../lib/daily-pick.js';
import { serialTitles } from '../lib/episode-title.js';
import { genreTabs } from './genres.js';
import { showLook } from '../lib/show-look.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd, collectionLd } from '../seo/jsonld.js';

const ALL = 'all';
const LOOKBACK_DAYS = 7;   // a calendar day with nothing aired falls back to the nearest earlier day

/** The show's feature.json (with its folder), or null when the show has no featured page. */
export async function loadFeature(card) {
  const folder = await findShowFolder(config.paths.assetsMaster, card.slug, card.genre);
  if (!folder) return null;
  const dir = path.join(folder, 'feature');
  try {
    const feature = JSON.parse(await fs.readFile(path.join(dir, 'feature.json'), 'utf8'));
    return { ...feature, dir };
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw new Error(`${path.join(dir, 'feature.json')}: ${err.message}`);
  }
}

export const art = (feature, rel) => path.join(feature.dir, rel);
export const outDir = (slug) => path.join('shows', slug, 'feature');

/**
 * Responsive set of one picture from feature.json: { file, alt, crop?: [left, top, width, height] }.
 * With a crop, only that region of the master is published (the master is never changed).
 */
export async function featureImage(feature, slug, spec, base, widths, sizes) {
  if (!spec?.file) return null;
  const src = art(feature, spec.file);
  const img = spec.crop
    ? await croppedResponsive(src, { left: spec.crop[0], top: spec.crop[1], width: spec.crop[2], height: spec.crop[3] }, outDir(slug), base, widths, sizes)
    : await responsive(src, outDir(slug), base, widths, sizes);
  return { ...img, alt: spec.alt || '' };
}
const categoryPath = (slug, cat) => (cat === ALL ? `/shows/${slug}/episodes/` : `/shows/${slug}/${cat}/`);

/** Tile picture: the left part of a category banner (the scene; the lettering is on the right). */
async function tileThumb(feature, slug, cat) {
  const file = feature.categories?.[cat];
  if (!file) return null;
  const src = art(feature, file);
  const { width, height } = await size(src);
  const region = { left: 0, top: 0, width: Math.min(width, Math.round(height * 1.15)), height };
  return croppedResponsive(src, region, outDir(slug), `tile-${cat}`, [200, 400], '(max-width: 1100px) 7vw, 96px');
}

async function banner(feature, slug, cat) {
  const file = feature.categories?.[cat];
  if (!file) return null;
  return responsive(art(feature, file), outDir(slug), `banner-${cat}`, [980, 1960], 'min(100vw - 40px, 1640px)');
}

/**
 * Pictures that belong to a look, not to the page: published here, placed by the look's style sheet
 * (crv.fe static/css/looks), which names the files.
 */
export async function publishPaintedArt(feature, slug, art) {
  for (const [base, spec, widths] of art) await featureImage(feature, slug, spec, base, widths, '');
}

/** Browse tiles in display order: the show's categories, then All Episodes. */
async function tiles({ feature, card, categories, total }) {
  const list = [
    ...categories.map((c) => ({ slug: c.slug, name: c.name, count: c.episode_count })),
    { slug: ALL, name: 'All Episodes', count: total },
  ];
  const out = [];
  for (const t of list) {
    out.push({
      ...t,
      count: `${Number(t.count).toLocaleString('en-US')} ${t.count === 1 ? 'episode' : 'episodes'}`,
      href: categoryPath(card.slug, t.slug),
      image: await tileThumb(feature, card.slug, t.slug),
    });
  }
  return out;
}

function shiftDay(ymd, days) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Does the episode's stream actually play? Asks the API for the address (with the site's
 * audio key, as the page will) and fetches the first byte. Some stream files are broken on
 * the stream host, so the daily pick prefers one that answers.
 */
export async function streamWorks(episodeId) {
  if (!config.player.key) return false;
  try {
    const res = await fetch(`${config.api.url}/episodes/${episodeId}/audio`, {
      headers: { 'X-API-Key': config.player.key, Accept: 'application/json' }, signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return false;
    const { data } = await res.json();
    const head = await fetch(data.url, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(15000) });
    await head.body?.cancel();
    return head.status === 200 || head.status === 206;
  } catch {
    return false;
  }
}

/**
 * "N Years Ago Today": an episode first aired on today's date (site time zone).
 * Several on one day: the choice moves on each year, skipping any whose stream doesn't play.
 * None that day: the nearest earlier day within a week ("This Week").
 */
export async function anniversary({ card, now = new Date() }) {
  const db = await data();
  const today = localDate(config.home.timezone, now);
  const year = parseInt(today.slice(0, 4), 10);
  for (let back = 0; back <= LOOKBACK_DAYS; back++) {
    const day = shiftDay(today, back);
    const rows = await db.onThisDay(card.slug, day.slice(5));
    if (!rows.length) continue;
    const start = year % rows.length;
    const order = rows.map((_, i) => rows[(start + i) % rows.length]);
    let pick = order[0];
    let playable = false;
    for (const candidate of order) {
      if (await streamWorks(candidate.id)) { pick = candidate; playable = true; break; }
    }
    const e = await db.episode(pick.id);
    if (!e) continue;
    const aired = String(e.released).slice(0, 10);
    const yearsAgo = year - parseInt(aired.slice(0, 4), 10);
    const href = episodePath(card.slug, { number: e.episode_number, title: e.title, id: e.episode_id });
    const image = await episodeArt({ showSlug: card.slug, genreSlug: card.genre, pagePath: href, images: e.images });
    return {
      label: `${yearsAgo} Years Ago ${back ? 'This Week' : 'Today'}`,
      date: formatDate(aired, 'day'),
      datetime: isoDate(aired),
      title: e.title,
      href,
      teaser: e.synopsis || '',
      image: image && { ...image, sizes: '(max-width: 1100px) 38vw, 560px' },
      player: playable ? { episodeId: e.episode_id, apiUrl: config.player.apiUrl, key: config.player.key } : null,
    };
  }
  return null;
}

/** Everything the featured show page adds to the regular show context. */
export async function featureContext({ feature, card, episodes, now }) {
  const db = await data();
  const slug = card.slug;
  const categories = (await db.showCategories(slug)).filter((c) => feature.categories?.[c.slug]);
  const hero = feature.hero || {};
  const welcome = feature.welcome || {};
  const sized = (f, base, widths, sizes) => featureImage(feature, slug, f, base, widths, sizes);
  await publishPaintedArt(feature, slug, [['mic', hero.mic, [300, 602]], ['welcome', welcome.art, [352, 703]]]);
  return {
    banner: await sized(hero.title, 'title', [387], '(max-width: 1100px) 34vw, 420px'),
    host: welcome.host ? {
      greeting: welcome.art?.alt || '', text: welcome.text || '',
      ...(await sized(welcome.host, 'host', [270, 539], '(max-width: 1100px) 18vw, 270px')),
      name: welcome.host.name, href: welcome.host.person ? `/people/${welcome.host.person}/` : null,
    } : null,
    featured: feature.anniversary ? await anniversary({ card, now }) : null,
    sections: {
      title: feature.browse?.title || 'Browse the Archive',
      intro: (feature.browse?.intro || '').replace('{count}', episodes.length.toLocaleString('en-US')),
      tiles: await tiles({ feature, card, categories, total: episodes.length }),
    },
  };
}

/** /shows/<slug>/<category>/ for each category, and /shows/<slug>/episodes/ for all of them. */
export async function buildCategoryPages({ feature, card, show, episodes, streams = new Set(), siteImages, assets, now }) {
  const db = await data();
  const slug = card.slug;
  const categories = (await db.showCategories(slug)).filter((c) => feature.categories?.[c.slug]);
  const membership = new Map();
  for (const row of await db.showEpisodeCategories(slug)) membership.set(row.episode_id, row.categories);
  const serial = serialTitles(episodes);
  const allTiles = await tiles({ feature, card, categories, total: episodes.length });
  const nameOf = new Map(categories.map((c) => [c.slug, c.name]));

  const row = (e) => ({
    episode_number: e.episode_number,
    title: serial(e) || (e.title && e.title.toLowerCase() !== 'unknown' ? e.title : null),
    href: episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }),
    date: formatDate(e.released, e.released_precision),
    datetime: isoDate(e.released, e.released_precision),
    status: recordingLabel(e.recording_status),
    on_hand: e.on_hand,
    // Shown small under the title.
    arc_title: (membership.get(e.id) || []).filter((c) => nameOf.has(c)).map((c) => nameOf.get(c)).join(', '),
    listen: streams.has(Number(e.id)),
  });

  const pages = [];
  const list = [
    ...categories.map((c) => ({ slug: c.slug, name: c.name, intro: c.description || '', episodes: episodes.filter((e) => (membership.get(e.id) || []).includes(c.slug)) })),
    { slug: ALL, name: 'All Episodes', intro: `Every episode of ${show.title}, in broadcast order.`, episodes },
  ];
  for (const cat of list) {
    const urlPath = categoryPath(slug, cat.slug);
    const heading = cat.slug === ALL ? `${show.title}: All Episodes` : `${show.title}: ${cat.name}`;
    const crumbs = [
      { label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' },
      { label: show.title, href: `/shows/${slug}/` }, { label: cat.name },
    ];
    const count = `${cat.episodes.length.toLocaleString('en-US')} ${cat.episodes.length === 1 ? 'episode' : 'episodes'}`;
    const img = await banner(feature, slug, cat.slug);
    const context = {
      ...baseContext({ section: 'shows', images: siteImages, assets, now }),
      page: {
        title: fitTitle(
          `${cat.name} Episodes — ${show.title} | ${config.siteName}`,
          `${cat.name} — ${show.title} | ${config.siteName}`,
          `${cat.name} — ${show.title}`,
        ),
        description: fitDescription(`${count} of ${show.title}. ${cat.intro}`),
        canonical: absolute(urlPath),
        ogImage: absolute(img ? img.src : siteImages.heroOg),
      },
      breadcrumb: crumbs,
      genreTabs: await genreTabs(card.genre),
      look: showLook(card),
      show: { slug, title: show.title },
      category: { slug: cat.slug, name: cat.name, heading, intro: cat.intro, count, banner: img },
      episodes: cat.episodes.map(row),
      tiles: allTiles.filter((t) => t.slug !== cat.slug),
      jsonld: [
        breadcrumbLd(crumbs),
        collectionLd({
          name: heading, description: cat.intro, url: absolute(urlPath),
          items: cat.episodes.slice(0, 100).map((e) => ({ url: row(e).href, name: row(e).title || `Episode ${e.episode_number}` })),
        }),
      ],
    };
    await renderPage('pages/show-category.njk', urlPath, context);
    pages.push({ path: urlPath, images: img ? [absolute(img.src)] : [] });
  }
  return pages;
}
