// Master PNGs (crv.assets) → published WebP sizes in the web root.
// Outputs are skipped when they are newer than their master and the right size, so rebuilds
// are quick; widths a responsive set no longer uses are removed.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { hasSize, removeStaleWidths } from './cache.js';

async function mtime(p) {
  try { return (await fs.stat(p)).mtimeMs; } catch { return 0; }
}

// Fresh: newer than its master and, when a size is given, exactly that size. The size check
// catches outputs made by an older rule (e.g. a crop) that are newer than the master.
async function fresh(src, dest, expect) {
  if ((await mtime(dest)) < (await mtime(src))) return false;
  return expect ? hasSize(dest, expect) : true;
}

function toUrl(relPath) {
  return '/' + relPath.split(path.sep).join('/');
}

async function write(src, relOut, transform, expect) {
  const dest = path.join(config.paths.output, relOut);
  if (!(await fresh(src, dest, expect))) {
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await transform(sharp(src)).toFile(dest);
  }
  return dest;
}

/**
 * Responsive set: <relDir>/<base>-<width>.webp for each width (never upscaled).
 * Returns { src, srcset, sizes, width, height } for an <img>.
 */
export async function responsive(src, relDir, base, widths, sizes) {
  const meta = await sharp(src).metadata();
  const usable = [...new Set(widths.map((w) => Math.min(w, meta.width)))].sort((a, b) => a - b);
  const entries = [];
  for (const w of usable) {
    const rel = path.join(relDir, `${base}-${w}.webp`);
    const expect = { width: w, height: Math.round((meta.height * w) / meta.width) };
    await write(src, rel, (img) => img.resize({ width: w }).webp({ quality: config.images.quality, alphaQuality: 90 }), expect);
    entries.push({ url: toUrl(rel), w });
  }
  await removeStaleWidths(path.join(config.paths.output, relDir), base, usable);
  const largest = entries[entries.length - 1];
  return {
    src: largest.url,
    srcset: entries.map((e) => `${e.url} ${e.w}w`).join(', '),
    sizes,
    width: largest.w,
    height: Math.round((meta.height * largest.w) / meta.width),
  };
}

/**
 * Responsive set of one region of an image (e.g. the picture half of a banner whose
 * other half is lettering): <relDir>/<base>-<width>.webp. The master is not changed.
 */
export async function croppedResponsive(src, region, relDir, base, widths, sizes) {
  const usable = [...new Set(widths.map((w) => Math.min(w, region.width)))].sort((a, b) => a - b);
  const entries = [];
  for (const w of usable) {
    const rel = path.join(relDir, `${base}-${w}.webp`);
    const expect = { width: w, height: Math.round((region.height * w) / region.width) };
    await write(src, rel, (img) => img.extract(region).resize({ width: w }).webp({ quality: config.images.quality }), expect);
    entries.push({ url: toUrl(rel), w });
  }
  await removeStaleWidths(path.join(config.paths.output, relDir), base, usable);
  const largest = entries[entries.length - 1];
  return {
    src: largest.url,
    srcset: entries.map((e) => `${e.url} ${e.w}w`).join(', '),
    sizes,
    width: largest.w,
    height: Math.round((region.height * largest.w) / region.width),
  };
}

/** One fixed-size WebP (no resizing), optionally cropped. Returns its URL. */
export async function single(src, rel, extract) {
  await write(src, rel, (img) => (extract ? img.extract(extract) : img).webp({ quality: 88, alphaQuality: 95 }));
  return toUrl(rel);
}

/** A JPEG for social previews (og:image). Returns its URL. */
export async function socialJpeg(src, rel, width = 1200) {
  await write(src, rel, (img) => img.resize({ width }).flatten({ background: '#f2dfb8' }).jpeg({ quality: 82, mozjpeg: true }));
  return toUrl(rel);
}

/** A JPEG cropped to the 1.91:1 shape social sites show (1200×628), from the centre. Returns its URL. */
export async function socialCrop(src, rel, width = 1200, height = 628) {
  await write(src, rel, (img) => img.resize({ width, height, fit: 'cover', position: 'centre' }).flatten({ background: '#f2dfb8' }).jpeg({ quality: 82, mozjpeg: true }));
  return toUrl(rel);
}

export async function size(src) {
  const { width, height } = await sharp(src).metadata();
  return { width, height };
}
