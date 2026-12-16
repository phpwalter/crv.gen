// Cast portraits: crv.assets/people/<folder>/<image_id>.webp masters →
// /people/<slug>/<slug>-<w>.webp next to the (future) person page.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { responsive } from './pipeline.js';

const WIDTHS = [96, 192];

// Walter's stand-in for people without a portrait (crv.assets/people/person-placeholder.png),
// published once under /people/_placeholder/. Marked { placeholder: true } so pages give it empty
// alt text and never use it as a share or search image.
const PLACEHOLDER = 'person-placeholder.png';
async function placeholder(widths, sizes, name) {
  const master = path.join(config.paths.assetsMaster, 'people', PLACEHOLDER);
  try { await fs.access(master); } catch { return null; }
  const img = await responsive(master, path.join('people', '_placeholder'), name, widths, sizes);
  return img ? { ...img, placeholder: true } : null;
}
const SIZES = '96px';

/** Portrait thumbnail set for a person ({ slug, folder, portrait }); the placeholder without one. */
export async function portraitThumb(person) {
  const master = person.portrait && person.folder ? path.join(config.paths.assetsMaster, 'people', person.folder, person.portrait) : null;
  if (master && await fs.access(master).then(() => true, () => false)) {
    return responsive(master, path.join('people', person.slug), `${person.slug}-thumb`, WIDTHS, SIZES);
  }
  return placeholder(WIDTHS, SIZES, 'person-placeholder-thumb');
}

const PAGE_WIDTHS = [320, 640];
const PAGE_SIZES = '(max-width: 1100px) 26vw, 320px';

/** The portrait at the top of a person page; the placeholder without one. */
export async function portraitLarge(person) {
  const master = person.portrait && person.folder ? path.join(config.paths.assetsMaster, 'people', person.folder, person.portrait) : null;
  if (master && await fs.access(master).then(() => true, () => false)) {
    return responsive(master, path.join('people', person.slug), person.slug, PAGE_WIDTHS, PAGE_SIZES);
  }
  return placeholder(PAGE_WIDTHS, PAGE_SIZES, 'person-placeholder');
}
