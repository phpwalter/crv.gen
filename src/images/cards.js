// Show and genre cards: <slug>-card.png masters → <slug>-card-<w>.webp next to the page.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { findShowFolder, findImage } from '../lib/assets.js';
import { croppedResponsive, responsive, size, socialJpeg } from './pipeline.js';

const SHOW_SIZES = '(max-width: 1100px) 31vw, 270px';
// Width up to which the regular 5:4 card swaps to its wide "-mobile" art.
// null = never (pages have an 880px minimum until the phone layout is done).
// Genre pages use the wide art at every size regardless.
export const MOBILE_MAX = null;

const MOBILE_SIZES = 'calc(100vw - 40px)';
const MOBILE_WIDTHS = [480, 960, 1400];
const GENRE_SIZES = '(max-width: 1100px) 47vw, 410px';

/** Card image for a show, or null if it has no card art yet. */
export async function showCard(show) {
  const folder = await findShowFolder(config.paths.assetsMaster, show.slug, show.genre);
  const master = await findImage(folder, show.slug, 'card');
  if (!master) return null;
  const outDir = path.join('shows', show.slug);
  const img = await responsive(master, outDir, `${show.slug}-card`, config.images.card, SHOW_SIZES);
  const mobileMaster = await findImage(folder, show.slug, 'card-mobile');
  if (mobileMaster) {
    img.mobile = {
      ...(await responsive(mobileMaster, outDir, `${show.slug}-card-mobile`, MOBILE_WIDTHS, MOBILE_SIZES)),
      media: MOBILE_MAX ? `(max-width: ${MOBILE_MAX}px)` : null,
    };
  }
  return img;
}

// Person pages head each show's credits with its title art (a transparent logo, title-art.png) at a third of
// the content width; a show without title art uses its wide "-mobile" card instead.
const HEAD_SIZES = '(max-width: 900px) 33vw, 410px';
const headCache = new Map();

async function findTitleArt(folder, slug) {
  return (await findImage(folder, slug, 'title-art')) || (await findPlainImage(folder, 'title-art'));
}

async function findPlainImage(folder, name) {
  for (const ext of ['.png', '.webp', '.jpg', '.jpeg']) {
    const file = path.join(folder, `${name}${ext}`);
    try { if ((await fs.stat(file)).isFile()) return file; } catch { /* not there */ }
  }
  return null;
}

/**
 * The image heading a show's credits on a person page: { ...responsive set, kind: 'title' | 'card' },
 * or null if the show has neither title art nor "-mobile" card art yet.
 */
export function showCardHead(slug) {
  if (!headCache.has(slug)) {
    headCache.set(slug, (async () => {
      const folder = await findShowFolder(config.paths.assetsMaster, slug);
      if (!folder) return null;
      const title = await findTitleArt(folder, slug);
      if (title) return { ...(await responsive(title, path.join('shows', slug), `${slug}-title-art`, MOBILE_WIDTHS, HEAD_SIZES)), kind: 'title' };
      const mobile = await findImage(folder, slug, 'card-mobile');
      if (mobile) return { ...(await responsive(mobile, path.join('shows', slug), `${slug}-card-mobile`, MOBILE_WIDTHS, HEAD_SIZES)), kind: 'card' };
      return null;
    })());
  }
  return headCache.get(slug);
}

/** Card image for a genre, or null if it has no card art yet. */
export async function genreCard(genre) {
  const folder = path.join(config.paths.assetsMaster, 'genre', genre.slug);
  const master = await findImage(folder, genre.slug, 'card');
  if (!master) return null;
  return responsive(master, path.join('genre', genre.slug), `${genre.slug}-card`, config.images.card, GENRE_SIZES);
}

// The picture part of a genre card, without its lettering or torn edge: [left, top, width, height] of the master.
const SCENE = { westerns: [300, 46, 885, 404], comedy: [130, 46, 1055, 404] };
const SCENE_DEFAULT = [150, 46, 1035, 404];
const sceneCache = new Map();

/** A genre's scene (used behind its name, on its tile, and on covers of shows without art), or null. */
export function genreScene(slug) {
  const genre = slug || 'other';
  if (!sceneCache.has(genre)) {
    sceneCache.set(genre, (async () => {
      const master = await findImage(path.join(config.paths.assetsMaster, 'genre', genre), genre, 'card')
        // "Other" has no art of its own: it borrows Drama's masks.
        || await findImage(path.join(config.paths.assetsMaster, 'genre', 'drama'), 'drama', 'card');
      if (!master) return null;
      const [left, top, width, height] = SCENE[genre] || SCENE_DEFAULT;
      const whole = await size(master);
      if (left + width > whole.width || top + height > whole.height) return null;
      return croppedResponsive(master, { left, top, width, height }, path.join('genre', genre), `${genre}-scene`, [520, 1040], '(max-width: 760px) 46vw, 320px');
    })());
  }
  return sceneCache.get(genre);
}

/** The wide painting at the top of a show's page (its "-mobile" card without the torn edge), or null. */
export async function showBanner(show) {
  const master = await findImage(await findShowFolder(config.paths.assetsMaster, show.slug, show.genre), show.slug, 'card-mobile');
  if (!master) return null;
  const { width, height } = await size(master);
  const edge = Math.round(height * 0.035);
  return croppedResponsive(master, { left: edge, top: edge, width: width - 2 * edge, height: height - 2 * edge },
    path.join('shows', show.slug), `${show.slug}-banner`, [560, 1120], '(max-width: 760px) calc(100vw - 28px), (max-width: 1100px) 42vw, 560px');
}

const BANNER_SIZES = 'min(100vw - 40px, 1680px)';

/** Genre page banner (<slug>-banner.png), or null if the genre has none yet. */
export async function genreBanner(genre) {
  const folder = path.join(config.paths.assetsMaster, 'genre', genre.slug);
  const master = await findImage(folder, genre.slug, 'banner');
  if (!master) return null;
  const outDir = path.join('genre', genre.slug);
  const img = await responsive(master, outDir, `${genre.slug}-banner`, [1000, 1680, 2000], BANNER_SIZES);
  img.og = await socialJpeg(master, path.join(outDir, `${genre.slug}-banner-og.jpg`));
  return img;
}
