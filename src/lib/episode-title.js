// Display titles for serial episodes.
//
// A serial repeats one title across every part: I Love a Mystery has 1,687 episodes
// but only 64 titles, so pages, <title> tags and links all read alike. Where an
// episode's title is just the serial's name (or it has none), the display title
// adds its place in the serial: "The Case of the Roxy Mob, Episode 2". When a show ran the same
// serial more than once (ILAM remade 33 of them in 1949–52), the run's first year
// tells them apart: "Blood on the Cat (1943), Episode 3".
//
// Episodes with their own chapter titles ("The Ghoul in the Grave", part 6 of
// Adventures by Morse's "The City of the Dead") keep them. Stored titles and URLs
// never change; this is presentation only.

// Serial names may carry a note on the run, "Blood on the Cat (Mutual, 1951)": compare without it.
const bare = (t) => String(t || '').trim().replace(/\s*\([^()]*\)$/, '');
const norm = (t) => bare(t).toLowerCase().replace(/^the\s+/, '').replace(/\s+/g, ' ');
const realTitle = (t) => (t && String(t).trim() && String(t).toLowerCase() !== 'unknown' ? String(t).trim() : null);
const idOf = (e) => e.episode_id ?? e.id;

/** Arc fields from either API shape: list rows (arc_title, arc_part) or full records (arc: {...}). */
function arcOf(e) {
  if (e.arc && e.arc.title) return { title: e.arc.title, part: e.arc.part, of: e.arc.parts_planned ?? null };
  if (e.arc_title) return { title: e.arc_title, part: e.arc_part, of: null };
  return null;
}

/**
 * Work out display titles for one show's episodes.
 * Returns a lookup: (episode) => "Title, Episode N" | "Title (1943), Episode N" | null (use the plain title).
 */
export function serialTitles(episodes) {
  const sorted = [...episodes].sort((a, b) => (a.episode_number ?? Infinity) - (b.episode_number ?? Infinity));

  // A run is consecutive episodes of one serial with rising part numbers.
  const runs = [];
  let cur = null;
  for (const e of sorted) {
    const arc = arcOf(e);
    if (!arc || arc.part == null) { cur = null; continue; }
    if (cur && norm(cur.title) === norm(arc.title) && arc.part > cur.lastPart) {
      cur.items.push({ e, part: arc.part });
      cur.lastPart = arc.part;
      cur.of = cur.of ?? arc.of;
    } else {
      cur = { title: arc.title, items: [{ e, part: arc.part }], lastPart: arc.part, of: arc.of };
      runs.push(cur);
    }
  }

  const runsPerTitle = new Map();
  for (const r of runs) runsPerTitle.set(norm(r.title), (runsPerTitle.get(norm(r.title)) || 0) + 1);

  const labels = new Map();
  for (const r of runs) {
    const single = r.items.length === 1 && r.items[0].part === 1 && !(r.of > 1);
    if (single) continue;                                    // a one-part "serial" is just an episode
    const first = r.items.find((x) => x.e.released)?.e.released;
    const year = runsPerTitle.get(norm(r.title)) > 1 && first ? String(first).slice(0, 4) : '';
    for (const { e, part } of r.items) {
      const own = realTitle(e.title);
      if (own && norm(own) !== norm(r.title)) continue;      // its own chapter title says enough
      labels.set(idOf(e), `${own || bare(r.title)}${year ? ` (${year})` : ''}, Episode ${part}`);
    }
  }
  return (e) => (e ? labels.get(idOf(e)) ?? null : null);
}
