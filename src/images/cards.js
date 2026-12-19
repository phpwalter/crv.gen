// Show and genre cards: <slug>-card.png masters → <slug>-card-<w>.webp next to the page.
import path from 'node:path';
import { config } from '../config.js';
import { findShowFolder, findImage } from '../lib/assets.js';
import { responsive, socialJpeg } from './pipeline.js';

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

// Person pages head each show's credits with its wide "-mobile" card at a third of the content width.
const HEAD_SIZES = '(max-width: 900px) 33vw, 410px';
const headCache = new Map();

/** A show's wide card for heading a person page's credits, or null if it has no "-mobile" art yet. */
export function showCardHead(slug) {
  if (!headCache.has(slug)) {
    headCache.set(slug, (async () => {
      const folder = await findShowFolder(config.paths.assetsMaster, slug);
      const master = folder && await findImage(folder, slug, 'card-mobile');
      if (!master) return null;
      return responsive(master, path.join('shows', slug), `${slug}-card-mobile`, MOBILE_WIDTHS, HEAD_SIZES);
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
