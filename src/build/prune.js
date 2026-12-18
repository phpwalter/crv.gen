// Pages for people who are no longer on file: a person switched off in the database (a duplicate merged
// away, a record withdrawn) keeps the page an earlier build wrote unless something removes it.
//
// After a full person build, every folder under people/ that holds a person page but whose slug is not
// among the people now on file is removed, with the portrait copies inside it. A run for named people
// removes only those named who are no longer on file. Folders that are not person pages (people/_placeholder,
// or anything without a person page in it) are never touched. If the API answers with far fewer people than
// there are pages, nothing is removed: a failed or partial answer must not empty the site.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

export const PERSON_PAGE_MARK = '<article class="person"';
export const MIN_SHARE = 0.9;      // the people on file must be at least this share of the pages found

/**
 * Which folders to remove. `folders`: [{ name, isPersonPage }]; `active`: slugs of the people on file;
 * `only`: the slugs a named run was asked for (null for a full run). Returns { remove, refused }.
 */
export function stalePersonFolders(folders, active, only = null) {
  const on = new Set(active);
  const pages = folders.filter((f) => f.isPersonPage && !f.name.startsWith('_'));
  const asked = only ? new Set(only) : null;
  const remove = pages.filter((f) => !on.has(f.name) && (!asked || asked.has(f.name))).map((f) => f.name);
  if (!asked && pages.length && on.size < pages.length * MIN_SHARE) return { remove: [], refused: true };
  return { remove, refused: false };
}

/** Removes the stale person pages from the built site; returns the slugs removed. */
export async function prunePersonPages({ active, only = null, root = path.join(config.paths.output, 'people') }) {
  let entries;
  try { entries = await fs.readdir(root, { withFileTypes: true }); } catch { return []; }
  const folders = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    let isPersonPage = false;
    try { isPersonPage = (await fs.readFile(path.join(root, e.name, 'index.html'), 'utf8')).includes(PERSON_PAGE_MARK); } catch { /* no page */ }
    folders.push({ name: e.name, isPersonPage });
  }
  const { remove, refused } = stalePersonFolders(folders, active, only);
  if (refused) {
    console.warn(`people   ! ${active.length} people on file but ${folders.filter((f) => f.isPersonPage).length} person pages: no pages removed`);
    return [];
  }
  for (const slug of remove) await fs.rm(path.join(root, slug), { recursive: true, force: true });
  return remove;
}
