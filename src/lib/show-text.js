// Text for show pages: dates with their precision, network runs, cast groups,
// episode status. Pure functions, so they're easy to test.
import { isCast, isWriter, roleHeading } from './roles.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const DAYS = { mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays', sun: 'Sundays' };

/** "June 23, 1944" / "June 1944" / "1944", by precision (day, month, year). '' for none. */
export function formatDate(date, precision = 'day') {
  if (!date) return '';
  const [y, m, d] = String(date).slice(0, 10).split('-').map(Number);
  if (precision === 'year' || !m) return String(y);
  if (precision === 'month' || !d) return `${MONTHS[m - 1]} ${y}`;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** The same date for a `datetime` attribute, only as exact as it is known: "1946-04-11", "1946-04" or "1946". */
export function isoDate(date, precision = 'day') {
  return date ? String(date).slice(0, { year: 4, month: 7 }[precision] || 10) : '';
}

/** "1944–1950" from the first and last air dates. */
export function yearRange(first, last) {
  const a = first ? Number(String(first).slice(0, 4)) : null;
  const b = last ? Number(String(last).slice(0, 4)) : null;
  if (a && b && a !== b) return `${a}–${b}`;
  return String(a || b || '');
}

/** One network run as a line of text: "National Broadcasting Company · June 23 – September 15, 1944 · Fridays · 30 minutes". */
export function runLine(run) {
  const start = formatDate(run.start, run.start_precision);
  const end = formatDate(run.end, run.end_precision);
  const span = start && end ? dateSpan(run.start, run.start_precision, run.end, run.end_precision) : (start || end);
  const days = (run.air_days || []).map((d) => DAYS[d] || d).join(', ');
  const parts = [
    run.network,
    span,
    days || (run.frequency && run.frequency !== 'weekly' ? run.frequency : ''),
    run.runtime_minutes ? `${run.runtime_minutes} minutes` : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

/** "June 23 – September 15, 1944" (same year) or "April 11, 1945 – October 25, 1950". */
export function dateSpan(a, ap, b, bp) {
  const ya = String(a).slice(0, 4);
  const yb = String(b).slice(0, 4);
  if (ya === yb && ap === 'day' && bp === 'day' && String(a).slice(5, 7) === String(b).slice(5, 7)) {
    const [month, day] = formatDate(a, ap).replace(/,? \d{4}$/, '').split(' ');
    return `${month} ${day}–${Number(String(b).slice(8, 10))}, ${ya}`;
  }
  if (ya === yb && ap !== 'year' && bp !== 'year') {
    const first = formatDate(a, ap).replace(/,? \d{4}$/, '');
    return `${first} – ${formatDate(b, bp)}`;
  }
  return `${formatDate(a, ap)} – ${formatDate(b, bp)}`;
}

/**
 * Splits /shows/{slug}/people into performers (with the characters they played)
 * and crew grouped by role (announcers, hosts and narrators count as crew: lib/roles.js) ("Writer", "Director"...), each sorted by episodes.
 */
export function castGroups(people) {
  const performers = people.filter((p) => isCast(p.role.name, p.role.performer));
  const crew = new Map();
  for (const p of people.filter((x) => !isCast(x.role.name, x.role.performer))) {
    if (!crew.has(p.role.name)) crew.set(p.role.name, []);
    crew.get(p.role.name).push(p);
  }
  return {
    performers,
    crew: [...crew.entries()].map(([role, list]) => ({ role, heading: roleHeading(role, list.length), people: list })),
  };
}

/**
 * A show's Writers and Crew: one entry per person (a director-producer is listed once), with
 * `roles` [{ code, name, episodes }] busiest first, `role` naming them all ("Director, Producer"),
 * `episodes` their busiest role's count and `years` across all of them. Most episodes first.
 */
export function staffGroups(people) {
  const staff = people.filter((p) => !isCast(p.role.name, p.role.performer));
  return {
    writers: byPerson(staff.filter((p) => isWriter(p.role.name))),
    crew: byPerson(staff.filter((p) => !isWriter(p.role.name))),
  };
}

function byPerson(list) {
  const by = new Map();
  for (const p of list) {
    const key = p.id ?? p.slug ?? p.name;
    let m = by.get(key);
    if (!m) by.set(key, (m = { ...p, roles: [], episodes: 0, years: null }));
    m.roles.push({ code: p.role.code, name: p.role.name, episodes: p.episodes || 0 });
    m.episodes = Math.max(m.episodes, p.episodes || 0);
    m.show_credit = m.show_credit || p.show_credit;
    const y = p.years;
    if (y && y.first != null) {
      m.years = m.years
        ? { first: Math.min(m.years.first, y.first), last: Math.max(m.years.last, y.last ?? y.first) }
        : { first: y.first, last: y.last ?? y.first };
    }
  }
  const out = [...by.values()];
  for (const m of out) {
    m.roles.sort((a, b) => b.episodes - a.episodes);
    m.role = { code: m.roles.map((r) => r.code).join(','), name: m.roles.map((r) => r.name).join(', '), performer: false };
  }
  return out.sort((a, b) => b.episodes - a.episodes || String(a.sort_name || a.name).localeCompare(String(b.sort_name || b.name)));
}

/** "120 episodes as Director, 80 as Producer · 1945–1949"; one role reads as creditLine. */
export function staffLine(p) {
  const counts = new Set((p.roles || []).map((r) => r.episodes));
  if (!p.roles || p.roles.length < 2 || counts.size < 2) return creditLine(p);
  const [first, ...rest] = p.roles;
  const eps = [`${first.episodes} ${first.episodes === 1 ? 'episode' : 'episodes'} as ${first.name}`, ...rest.map((r) => `${r.episodes} as ${r.name}`)].join(', ');
  const yrs = p.years ? (p.years.first === p.years.last ? String(p.years.first) : `${p.years.first}–${p.years.last}`) : '';
  return [eps, yrs].filter(Boolean).join(' · ');
}

/**
 * The principal cast for a show page. A serial's main cast is everyone who played one of its main
 * characters (`mainPlayers`, by name); any other show gets its top `top` performers by episodes.
 * A serial whose main characters have no credited players falls back to the top `top` too.
 */
export function principalCast(performers, { mainPlayers = null, top = 6 } = {}) {
  const byEpisodes = [...performers].sort((a, b) => (b.episodes || 0) - (a.episodes || 0));
  if (mainPlayers && mainPlayers.size) {
    const main = byEpisodes.filter((p) => mainPlayers.has(p.name));
    if (main.length) return main;
  }
  return byEpisodes.slice(0, top);
}

/** "218 episodes · 1945–1949" for a cast line. */
export function creditLine(p) {
  const eps = p.episodes ? `${p.episodes} ${p.episodes === 1 ? 'episode' : 'episodes'}` : '';
  const yrs = p.years ? (p.years.first === p.years.last ? String(p.years.first) : `${p.years.first}–${p.years.last}`) : '';
  return [eps, yrs].filter(Boolean).join(' · ');
}

/** Label for an episode's recording status. */
export function recordingLabel(status) {
  return { 'on hand': 'In the collection', surviving: 'Survives', lost: 'Lost', unknown: '' }[status] ?? (status || '');
}

/** Short page description when the show has none: "Boston Blackie (1944–1950): 230 episodes logged, cast and characters." */
export function fallbackDescription(show, episodeCount) {
  const yrs = yearRange(show.first_aired, show.last_aired);
  const eps = episodeCount ? `${episodeCount} ${episodeCount === 1 ? 'episode' : 'episodes'} logged, ` : '';
  return `${show.title}${yrs ? ` (${yrs})` : ''}: ${eps}cast, characters and broadcast history of the old-time radio show.`;
}

/**
 * Paragraphs for a description. Blank lines in the text are kept; a long text
 * without any is split after every few sentences so it doesn't read as one block.
 */
export function paragraphs(text, sentencesPer = 3, minLength = 450) {
  const blocks = String(text || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  if (blocks.length !== 1 || blocks[0].length < minLength) return blocks;
  // Sentence ends: ". " / "? " / "! " followed by a capital, not after an initial ("E. G.") or title ("Dr.").
  const sentences = blocks[0].split(/(?<=(?<![A-Z]|\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs))[.!?]["’”]?)\s+(?=[A-Z"“])/);
  const out = [];
  for (let i = 0; i < sentences.length; i += sentencesPer) out.push(sentences.slice(i, i + sentencesPer).join(' '));
  return out;
}

/**
 * The characters in a cast line, at most `max`: { as: [{ name, href }], asMore }. A name links when
 * `pages` (name -> url) has a page for that character.
 */
export function castCharacters(names, max = 3, pages = new Map()) {
  const list = names || [];
  const shown = list.length <= max ? list : list.slice(0, max);
  return { as: shown.map((name) => ({ name, href: pages.get(name) || null })), asMore: list.length - shown.length };
}

/** "Boston Blackie" / "Jim, Ted and 14 more" : at most `max` names. */
export function characterList(names, max = 3) {
  const list = names || [];
  if (list.length <= max) return list.join(', ');
  return `${list.slice(0, max).join(', ')} and ${list.length - max} more`;
}
