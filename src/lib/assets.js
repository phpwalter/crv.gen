// Locating master images under ASSETS_MASTER_PATH.
//   shows/<genre-slug>/<show-slug>/<show-slug>-card.<ext>
//   genre/<genre-slug>/<genre-slug>-card.<ext>
import fs from 'node:fs/promises';
import path from 'node:path';

const IMAGE_EXT = ['.png', '.webp', '.jpg', '.jpeg', '.avif'];

// A show's master folder. Looks under its genre first, then under every genre
// folder, so a show whose genre changed in the database is still found.
export async function findShowFolder(assetsMaster, showSlug, genreSlug) {
  const showsRoot = path.join(assetsMaster, 'shows');
  if (genreSlug) {
    const direct = path.join(showsRoot, genreSlug, showSlug);
    if (await isDir(direct)) return direct;
  }
  for (const genre of await subdirs(showsRoot)) {
    const candidate = path.join(showsRoot, genre, showSlug);
    if (await isDir(candidate)) return candidate;
  }
  return null;
}

// "<slug>-<kind>.<ext>" inside folder (kind: card, hero …), or null.
export async function findImage(folder, slug, kind) {
  if (!folder) return null;
  for (const ext of IMAGE_EXT) {
    const file = path.join(folder, `${slug}-${kind}${ext}`);
    if (await isFile(file)) return file;
  }
  return null;
}

async function subdirs(dir) {
  try {
    return (await fs.readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch { return []; }
}
async function isDir(p) { try { return (await fs.stat(p)).isDirectory(); } catch { return false; } }
async function isFile(p) { try { return (await fs.stat(p)).isFile(); } catch { return false; } }
