// The banner across the top of a show's section pages (Cast, Characters, one character …): the painting
// "banner-card.png" in the show's asset folder, with the show's card, the page name and the links on it.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { findImage, findShowFolder } from '../lib/assets.js';
import { croppedResponsive, responsive, size } from '../images/pipeline.js';

// A painted border is trimmed off: the banner fills the page, so it would be cut unevenly.
const TRIM = { x: 0.014, y: 0.046 };

/** { backdrop, art } for a show with a banner-card.png, or null. */
export async function showBanner(slug, genre) {
  const folder = await findShowFolder(config.paths.assetsMaster, slug, genre);
  const src = folder && path.join(folder, 'banner-card.png');
  if (!src || !await fs.access(src).then(() => true, () => false)) return null;
  const { width, height } = await size(src);
  const left = Math.round(width * TRIM.x);
  const top = Math.round(height * TRIM.y);
  const out = path.join('shows', slug, 'feature');
  const card = await findImage(folder, slug, 'card-mobile') || await findImage(folder, slug, 'card');
  return {
    backdrop: await croppedResponsive(src, { left, top, width: width - 2 * left, height: height - 2 * top }, out, 'backdrop', [800, 1580, 2400], '100vw'),
    art: card && { ...await responsive(card, out, 'banner-art', [560, 1120], '(max-width: 1100px) 46vw, 560px'), alt: '' },
  };
}
