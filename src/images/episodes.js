// Episode art: crv.assets/shows/<genre>/<show>/episodes/<image_id>.webp masters →
// <slug>-480/960/1600.webp next to the episode page, plus a 1200×628 JPEG for social previews.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { findShowFolder } from '../lib/assets.js';
import { responsive, socialCrop } from './pipeline.js';

const WIDTHS = [480, 960, 1600];
const SIZES = 'min(100vw - 40px, 1680px)';

/**
 * The episode's primary image for its page, or null (no image, not publishable, or master missing).
 * pagePath is the episode's URL ("/shows/x/episodes/045-title/"); files go into that folder.
 */
export async function episodeArt({ showSlug, genreSlug, pagePath, images }) {
  const img = (images || []).find((i) => i.is_primary && i.may_publish !== false)
    || (images || []).find((i) => i.may_publish !== false);
  if (!img) return null;
  const folder = await findShowFolder(config.paths.assetsMaster, showSlug, genreSlug);
  if (!folder) return null;
  const master = path.join(folder, 'episodes', img.file_name);
  try { await fs.access(master); } catch { return null; }

  const relDir = pagePath.replace(/^\/+|\/+$/g, '');
  const base = relDir.split('/').pop();
  const art = await responsive(master, relDir, base, WIDTHS, SIZES);
  art.og = await socialCrop(master, path.join(relDir, `${base}-og.jpg`));
  art.alt = img.caption || '';
  art.credit = img.credit || '';
  return art;
}
