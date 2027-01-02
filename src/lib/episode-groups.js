// Episode lists for shows with serials, in the Adventures by Morse layout: each serial's title,
// then its parts indented beneath it; an episode outside any serial stands on its own line.
// The same groups are used on every page that lists a serial show's episodes (show page,
// character pages, person pages), so they all read alike.
//
// A serial is a run: consecutive episodes of one serial title with rising part numbers. A show
// that remade a serial later (I Love a Mystery, 1949–52) gets a separate group for the remake.

const bare = (t) => String(t || '').trim().replace(/\s*\([^()]*\)$/, '');
const norm = (t) => bare(t).toLowerCase().replace(/^the\s+/, '').replace(/\s+/g, ' ');
const realTitle = (t) => (t && String(t).trim() && String(t).toLowerCase() !== 'unknown' ? String(t).trim() : null);
const idOf = (e) => e.episode_id ?? e.id;
const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Arc fields from either API shape: list rows (arc_title, arc_part) or full records (arc: {...}). */
function arcOf(e) {
  if (e.arc && e.arc.title) return { title: e.arc.title, part: e.arc.part ?? null };
  if (e.arc_title) return { title: e.arc_title, part: e.arc_part ?? null };
  return null;
}

const byBroadcast = (a, b) => (a.episode_number ?? Infinity) - (b.episode_number ?? Infinity)
  || String(a.released || '').localeCompare(String(b.released || ''));

/** Episode id -> { run, title, total } for a show's full episode list. */
export function serialRuns(episodes) {
  const out = new Map();
  let cur = null;
  let n = 0;
  for (const e of [...episodes].sort(byBroadcast)) {
    const arc = arcOf(e);
    if (!arc) { cur = null; continue; }
    const part = arc.part ?? 0;
    if (!(cur && norm(cur.title) === norm(arc.title) && part > cur.last)) {
      cur = { run: ++n, title: arc.title, total: 0, last: -Infinity };
    }
    cur.total++;
    cur.last = part;
    out.set(idOf(e), cur);
  }
  return out;
}

/** "The Ghoul in the Grave" when a part has a chapter title of its own; null when it only repeats the serial's. */
function chapterOf(e, serialTitle) {
  const own = realTitle(e.title);
  if (!own) return null;
  const o = norm(own).replace(/,?\s*(part|chapter)\s+\d+$/i, '');
  const s = norm(serialTitle);
  return o === s || o.startsWith(`${s},`) || o.startsWith(`${s} `) ? null : own;
}

/**
 * Groups for a list of episodes (a show's, or the subset a character or person is in):
 *   { kind: 'serial', title, href, count, collapsed, episodes: [{ label, chapter, number, href }] }
 *   { kind: 'single', title, number, date, href }   (date only when `dateOf` is given)
 * `all` is the show's full list, so a subset can say "3 of 10 parts". Groups are collapsible
 * (`collapsed`) when the list is long. Single episodes are titled with `titleOf`.
 */
export function episodeGroups(items, { all = items, hrefOf, serialHref = () => null, titleOf = (e) => realTitle(e.title), dateOf = () => null, collapseOver = 200 } = {}) {
  const runs = serialRuns(all);
  const collapsed = items.length > collapseOver;
  const groups = [];
  const open = new Map();
  for (const e of [...items].sort(byBroadcast)) {
    const run = runs.get(idOf(e));
    const arc = arcOf(e);
    if (!run || !arc) {
      groups.push({ kind: 'single', title: titleOf(e) || `Episode ${e.episode_number ?? ''}`.trim(), number: e.episode_number ?? null, date: dateOf(e), href: hrefOf(e) });
      continue;
    }
    let g = open.get(run.run);
    if (!g) {
      g = { kind: 'serial', title: run.title, href: serialHref(run.title), total: run.total, collapsed, episodes: [] };
      open.set(run.run, g);
      groups.push(g);
    }
    g.episodes.push({ label: arc.part != null ? `Episode ${arc.part}` : 'Episode', chapter: chapterOf(e, run.title), number: e.episode_number ?? null, href: hrefOf(e) });
  }
  for (const g of groups) {
    if (g.kind !== 'serial') continue;
    g.count = g.episodes.length < g.total ? `${g.episodes.length} of ${g.total} episodes` : plural(g.total, 'episode', 'episodes');
    delete g.total;
  }
  return groups;
}

/** True when this episode is a part of a serial. */
export const isSerialPart = (e) => Boolean(arcOf(e));

/** True when any of a show's episodes belongs to a serial. */
export const hasSerials = (episodes) => episodes.some((e) => arcOf(e));

/** True when at least half of a show's episodes are serial parts: list it by serial, not as a table. */
export const mostlySerial = (episodes) => episodes.length > 0 && episodes.filter((e) => arcOf(e)).length * 2 >= episodes.length;
