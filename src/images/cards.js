// Show and genre cards: <slug>-card.png masters → <slug>-card-<w>.webp next to the page.
import path from 'node:path';
import { config } from '../config.js';
import { findShowFolder, findImage } from '../lib/assets.js';
import { responsive } from './pipeline.js';

const SHOW_SIZES = '(max-width: 1100px) 31vw, 270px';
const GENRE_SIZES = '(max-width: 1100px) 47vw, 410px';

/** Card image for a show, or null if it has no card art yet. */
export async function showCard(show) {
  const folder = await findShowFolder(config.paths.assetsMaster, show.slug, show.genre);
  const master = await findImage(folder, show.slug, 'card');
  if (!master) return null;
  return responsive(master, path.join('shows', show.slug), `${show.slug}-card`, config.images.card, SHOW_SIZES);
}

/** Card image for a genre, or null if it has no card art yet. */
export async function genreCard(genre) {
  const folder = path.join(config.paths.assetsMaster, 'genre', genre.slug);
  const master = await findImage(folder, genre.slug, 'card');
  if (!master) return null;
  return responsive(master, path.join('genre', genre.slug), `${genre.slug}-card`, config.images.card, GENRE_SIZES);
}
