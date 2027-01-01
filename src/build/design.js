// The design site: a few pages, for trying a design without building the whole site. design.json lists its shows and the
// people on its home page. `serve` sends every page that is not here to the main site (MAIN_SITE_URL).
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { data } from '../data/index.js';
import { copyStatic } from '../render/static.js';
import { siteImages } from '../images/site.js';
import { creditsByShow, creditTotals } from '../lib/person-text.js';
import { buildHome } from './home.js';
import { buildGenrePages, buildGenreIndex } from './genres.js';
import { buildShowPages } from './shows.js';
import { buildEpisodePages } from './episodes.js';
import { buildSearchPage } from './search.js';

const LIST = new URL('../../design.json', import.meta.url);
const VOICES = 8;

// Without this the command could write its short home page over the main site's, and remove shows from it.
function onlyForDesign() {
  if (!config.mainSiteUrl || config.mainSiteUrl === config.siteUrl) throw new Error('The design site needs MAIN_SITE_URL (the site that has all the pages), and its own OUTPUT_PATH and SITE_URL.');
}

/** Marks the folder as a design site. A folder with a site in it but no mark is left alone. */
async function claimOutput() {
  const mark = path.join(config.paths.output, '.design-site');
  await fs.mkdir(config.paths.output, { recursive: true });
  const names = await fs.readdir(config.paths.output);
  if (names.length && !names.includes('.design-site')) throw new Error(`${config.paths.output} holds another site. Give the design site an empty OUTPUT_PATH.`);
  await fs.writeFile(mark, '');
}

/**
 * The home page, the genre pages and each listed show's main page. `full` (slugs) adds those shows' episode, people and
 * character pages. Pages built earlier stay. Returns { pages, episodes }.
 */
export async function buildDesign({ full = [] } = {}) {
  onlyForDesign();
  const list = await designList();
  const unknown = full.filter((slug) => !list.shows.includes(slug));
  if (unknown.length) throw new Error(`Not in design.json: ${unknown.join(', ')}`);
  await claimOutput();
  await removeOtherShows(list.shows);
  const o = { siteImages: await siteImages(), assets: await copyStatic() };
  const [genres, shows, episodes] = await Promise.all([
    buildGenrePages(o),
    buildShowPages({ ...o, only: list.shows, subpagesFor: full }),
    full.length ? buildEpisodePages({ ...o, only: full }) : [],
    buildHome({ ...o, picks: list }), buildGenreIndex(o),
    buildSearchPage(o), searchIndexes(),
  ]);
  return { pages: genres.length + shows.length + 3, episodes: episodes.length };   // 3: home, all genres, search
}

export const designList = async () => JSON.parse(await fs.readFile(LIST, 'utf8'));

/** The main site's search indexes, unless `search` has made this site's own: that reads every show, which takes longer than all the rest. */
async function searchIndexes() {
  for (const file of ['search.json', 'search-people.json']) {
    const own = path.join(config.paths.output, 'assets', file);
    if (await fs.access(own).then(() => true, () => false)) continue;
    const res = await fetch(`${config.mainSiteUrl}/assets/${file}`);
    if (!res.ok) throw new Error(`${config.mainSiteUrl} has no /assets/${file} (${res.status}). Build the main site first.`);
    await fs.writeFile(own, await res.text(), 'utf8');
  }
}

/** Shows taken off the list. The pictures that the genre pages use are made again by the build that follows. */
async function removeOtherShows(slugs) {
  const root = path.join(config.paths.output, 'shows');
  for (const name of await fs.readdir(root).catch(() => [])) {
    const built = await fs.access(path.join(root, name, 'index.html')).then(() => true, () => false);
    if (built && !slugs.includes(name)) await fs.rm(path.join(root, name), { recursive: true });
  }
}

/** Puts eight other actors with a portrait, each in at least two shows, on the design site's home page. */
export async function pickVoices(random = Math.random) {
  onlyForDesign();
  const db = await data();
  const pool = (await db.people()).filter((p) => p.portrait && p.folder);
  const voices = [];
  while (voices.length < VOICES && pool.length) {
    const [p] = pool.splice(Math.floor(random() * pool.length), 1);
    const totals = creditTotals(creditsByShow(await db.personDetail(p.slug)));
    if (totals.shows > 1 && totals.roles.includes('Actor')) voices.push(p.slug);
  }
  await fs.writeFile(LIST, `${JSON.stringify({ ...await designList(), voices }, null, 2)}\n`, 'utf8');
  return voices;
}
