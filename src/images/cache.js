// Image cache checks that need no settings, so they can be tested on their own.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/**
 * True when the image file at `file` is exactly `expect.width` × `expect.height` pixels.
 * Reads the file into memory first: sharp keeps a file it opened by path open in its cache,
 * and on Windows an open file can't be overwritten when the output is then rebuilt.
 */
export async function hasSize(file, expect) {
  try {
    const { width, height } = await sharp(await fs.readFile(file)).metadata();
    return width === expect.width && height === expect.height;
  } catch {
    return false;
  }
}

/**
 * Names in `names` that are other widths of the responsive set `base`
 * (`<base>-<digits>.webp`) and not one of `keepWidths`. Other files never match:
 * `x-card-mobile-480.webp` is not a width of `x-card`.
 */
export function staleWidthFiles(names, base, keepWidths) {
  const keep = new Set(keepWidths.map(String));
  const head = `${base}-`;
  return names.filter((n) => {
    if (!n.startsWith(head) || !n.endsWith('.webp')) return false;
    const width = n.slice(head.length, -'.webp'.length);
    return /^\d+$/.test(width) && !keep.has(width);
  });
}

/** Delete the stale widths of `base` in `dir` (see staleWidthFiles). Returns the names removed. */
export async function removeStaleWidths(dir, base, keepWidths) {
  let names;
  try { names = await fs.readdir(dir); } catch { return []; }
  const stale = staleWidthFiles(names, base, keepWidths);
  for (const n of stale) await fs.rm(path.join(dir, n), { force: true });
  return stale;
}
