// Cast portraits: crv.assets/people/<folder>/<image_id>.webp masters →
// /people/<slug>/<slug>-<w>.webp next to the (future) person page.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { responsive } from './pipeline.js';

const WIDTHS = [96, 192];
const SIZES = '96px';

/** Portrait thumbnail set for a person ({ slug, folder, portrait }), or null without one. */
export async function portraitThumb(person) {
  if (!person.portrait || !person.folder) return null;
  const master = path.join(config.paths.assetsMaster, 'people', person.folder, person.portrait);
  try { await fs.access(master); } catch { return null; }
  return responsive(master, path.join('people', person.slug), `${person.slug}-thumb`, WIDTHS, SIZES);
}

const PAGE_WIDTHS = [320, 640];
const PAGE_SIZES = '(max-width: 1100px) 26vw, 320px';

/** The portrait at the top of a person page, or null without one. */
export async function portraitLarge(person) {
  if (!person.portrait || !person.folder) return null;
  const master = path.join(config.paths.assetsMaster, 'people', person.folder, person.portrait);
  try { await fs.access(master); } catch { return null; }
  return responsive(master, path.join('people', person.slug), person.slug, PAGE_WIDTHS, PAGE_SIZES);
}
