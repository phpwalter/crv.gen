// Text for person pages: life dates, credits grouped by show, summaries, links.
import { formatDate, dateSpan, characterList } from './show-text.js';

const year = (d) => (d ? Number(String(d).slice(0, 4)) : null);

/** "1916–2004" from born/died; "born 1916" / "died 2004" when only one is known; '' for neither. */
export function lifeYears(born, died) {
  const b = year(born);
  const d = year(died);
  if (b && d) return `${b}–${d}`;
  if (b) return `born ${b}`;
  if (d) return `died ${d}`;
  return '';
}

/** "Born March 16, 1916 · Died March 2, 2004" with each date at its own precision. */
export function lifeLine(p) {
  return [
    p.born ? `Born ${formatDate(p.born, p.born_precision || 'day')}` : '',
    p.died ? `Died ${formatDate(p.died, p.died_precision || 'day')}` : '',
  ].filter(Boolean).join(' · ');
}

const ROLE_ORDER = ['Actor', 'Narrator', 'Host', 'Announcer', 'Writer', 'Adapted by', 'Director', 'Producer', 'Music', 'Sound Effects', 'Original Author'];
function roleRank(role) { const i = ROLE_ORDER.indexOf(role); return i < 0 ? ROLE_ORDER.length : i; }

function addYears(map, role, ...ys) {
  if (!map.has(role)) map.set(role, []);
  map.get(role).push(...ys);
}

/** The episodes a person has one credit type on, each carrying only that credit (for per-role lists). */
function episodesAs(episodes, role) {
  return episodes.filter((e) => e.credits.some((c) => c.role === role)).map((e) => {
    const credits = e.credits.filter((c) => c.role === role);
    return { ...e, credits, role, performer: credits.some((c) => c.performer),
      characters: [...new Set(credits.flatMap((c) => c.characters))],
      creditedAs: credits.find((c) => c.creditedAs)?.creditedAs || null };
  });
}

/**
 * Episode and show credits grouped by show, oldest show first:
 * [{ slug, title, roles: ['Actor'], episodes: [...], first, last, showCredit,
 *    byRole: [{ role, episodes (only that credit on each), showCredit, first, last }] }]
 */
export function creditsByShow(person) {
  const shows = new Map();
  const get = (slug, title) => {
    if (!shows.has(slug)) shows.set(slug, { slug, title, roles: new Set(), episodes: [], years: [], showCredit: false, roleYears: new Map(), roleShowCredit: new Set(), roleChars: new Map() });
    return shows.get(slug);
  };
  for (const c of person.show_credits || []) {
    const s = get(c.show_slug, c.show);
    s.roles.add(c.role);
    s.showCredit = true;
    s.roleShowCredit.add(c.role);
    // Parts named on the show credit itself ("As Mrs. Niles"), for the show's line on the page.
    for (const ch of (c.characters || []).filter(Boolean)) {
      if (!s.roleChars.has(c.role)) s.roleChars.set(c.role, []);
      if (!s.roleChars.get(c.role).includes(ch)) s.roleChars.get(c.role).push(ch);
    }
    s.years.push(year(c.start), year(c.end));
    addYears(s.roleYears, c.role, year(c.start), year(c.end));
  }
  // One entry per episode: someone credited twice on an episode (Director and Producer) gets one
  // row with both credits stacked, so every page counts and lists the episode once.
  const byEpisode = new Map();
  for (const c of person.episode_credits || []) {
    const s = get(c.show_slug, c.show);
    s.roles.add(c.role);
    s.years.push(year(c.released));
    addYears(s.roleYears, c.role, year(c.released));
    const credit = { role: c.role, performer: Boolean(c.is_performer), characters: (c.characters || []).filter(Boolean), creditedAs: c.credited_as || null };
    const key = `${c.show_slug}\u0000${c.episode_id}`;
    if (byEpisode.has(key)) { byEpisode.get(key).credits.push(credit); continue; }
    const e = {
      id: c.episode_id,
      number: c.number,
      title: c.title && c.title.toLowerCase() !== 'unknown' ? c.title : null,
      date: formatDate(c.released, c.released_precision || 'day'),
      sortDate: c.released || '9999',
      precision: c.released_precision || 'day',
      credits: [credit],
    };
    byEpisode.set(key, e);
    s.episodes.push(e);
  }
  for (const e of byEpisode.values()) {
    e.credits.sort((a, b) => roleRank(a.role) - roleRank(b.role));
    e.role = e.credits.map((x) => x.role).join(' / ');            // what serial parts must share to fold
    e.performer = e.credits.some((x) => x.performer);
    e.characters = [...new Set(e.credits.flatMap((x) => x.characters))];
    e.creditedAs = e.credits.find((x) => x.creditedAs)?.creditedAs || null;
  }
  return [...shows.values()].map((s) => {
    const ys = s.years.filter(Boolean);
    const roles = [...s.roles].sort((a, b) => roleRank(a) - roleRank(b));
    s.episodes.sort((a, b) => a.sortDate.localeCompare(b.sortDate) || (a.number ?? 0) - (b.number ?? 0));
    const rows = foldSerials(s.episodes);
    return {
      slug: s.slug,
      title: s.title,
      roles,
      oneRole: roles.length === 1,
      episodes: s.episodes,
      rows,
      showCredit: s.showCredit,
      characters: [...new Set([...s.roleChars.values()].flat())],
      byRole: roles.map((role) => {
        const ry = (s.roleYears.get(role) || []).filter(Boolean);
        return { role, showCredit: s.roleShowCredit.has(role), characters: s.roleChars.get(role) || [], episodes: episodesAs(s.episodes, role),
          first: ry.length ? Math.min(...ry) : null, last: ry.length ? Math.max(...ry) : null };
      }),
      first: ys.length ? Math.min(...ys) : null,
      last: ys.length ? Math.max(...ys) : null,
    };
  }).sort((a, b) => (a.first ?? 9999) - (b.first ?? 9999) || a.title.localeCompare(b.title));
}

/**
 * Serials repeat one title across many consecutive episodes ("Yolo County: Battle
 * of the Century", parts 166–183). Consecutive episodes with the same title, role
 * and characters become one row: { title, parts, number: '166–183', date: 'September 6 – 29, 1939' }.
 * `foldable(e)` says which episodes are serial parts; others never fold, so an episode and its
 * re-production (Escape's two "The Vanishing Lady", #30 and #31) stay two rows.
 */
export function foldSerials(episodes, { foldable = () => true } = {}) {
  const rows = [];
  for (const e of episodes) {
    const prev = rows[rows.length - 1];
    const same = prev && e.title && prev.title === e.title && prev.role === e.role
      && foldable(e) && foldable(prev.items[prev.items.length - 1])
      && [...prev.characters].sort().join('|') === [...e.characters].sort().join('|') && (prev.creditedAs || '') === (e.creditedAs || '');
    if (same) { prev.items.push(e); continue; }
    rows.push({ ...e, items: [e] });
  }
  return rows.map((r) => {
    const first = r.items[0];
    const ref = { number: first.number, title: first.title, id: first.id };   // links go to the first part
    if (r.items.length === 1) return { ...r, parts: 1, items: undefined, ref };
    const last = r.items[r.items.length - 1];
    return {
      ...r,
      items: undefined,
      ref,
      parts: r.items.length,
      number: first.number && last.number ? `${first.number}–${last.number}` : (first.number || ''),
      date: first.sortDate && last.sortDate && first.date !== last.date
        ? dateSpan(first.sortDate, first.precision, last.sortDate, last.precision)
        : first.date,
    };
  });
}

/** "Actor · 149 episodes · 1939–1982" for a show block; "Actor · series credit · as Mrs. Niles" when the show credit names the part. */
export function showCreditLine(s) {
  const roles = s.roles || (s.role ? [s.role] : []);
  const eps = s.episodes.length ? `${s.episodes.length} ${s.episodes.length === 1 ? 'episode' : 'episodes'}` : (s.showCredit ? 'series credit' : '');
  const yrs = s.first ? (s.first === s.last ? String(s.first) : `${s.first}–${s.last}`) : '';
  const as = s.characters && s.characters.length ? `as ${characterList(s.characters)}` : '';
  return [roles.join(', '), eps, yrs, as].filter(Boolean).join(' · ');
}

/** Overall summary: { roles: ['Actor'], episodes: 149, shows: 2, first, last }. */
export function creditTotals(groups) {
  const roles = [...new Set(groups.flatMap((g) => g.roles))];
  const ids = new Set(groups.flatMap((g) => g.episodes.map((e) => e.id)));
  const firsts = groups.map((g) => g.first).filter(Boolean);
  const lasts = groups.map((g) => g.last).filter(Boolean);
  return {
    roles,
    episodes: ids.size,
    shows: groups.length,
    first: firsts.length ? Math.min(...firsts) : null,
    last: lasts.length ? Math.max(...lasts) : null,
  };
}

/** A page too bare for search results: no biography or source works, and only a credit or two. Visitors still reach it. */
export const isBarePerson = (person, totals) => !plainText(person.bio) && !(person.source_works || []).length
  && totals.shows <= 2 && totals.episodes <= 2;

/**
 * The page's summary, one row per credit type: [{ role, shows, episodes, first, last }], in role order.
 * An episode with two of a person's credits counts once under each.
 */
export function roleTotals(groups) {
  const by = new Map();
  for (const g of groups) for (const r of g.byRole || []) {
    if (!by.has(r.role)) by.set(r.role, { role: r.role, shows: 0, ids: new Set(), years: [] });
    const t = by.get(r.role);
    t.shows += 1;
    for (const e of r.episodes) t.ids.add(e.id);
    t.years.push(r.first, r.last);
  }
  return [...by.values()].sort((a, b) => roleRank(a.role) - roleRank(b.role)).map((t) => {
    const ys = t.years.filter(Boolean);
    return { role: t.role, shows: t.shows, episodes: t.ids.size, first: ys.length ? Math.min(...ys) : null, last: ys.length ? Math.max(...ys) : null };
  });
}

/** Page description when there's no biography: "Mercedes McCambridge: actor in 149 episodes of I Love a Mystery and CBS Radio Mystery Theater (1939–1982)." */
export function personDescription(name, groups, totals) {
  if (!groups.length) return `${name} in the Classic Radio Vault: old-time radio credits and biography.`;
  const roles = totals.roles.map((r) => r.toLowerCase()).join(' and ');
  const shows = groups.map((g) => g.title);
  const showText = shows.length <= 2 ? shows.join(' and ') : `${shows.slice(0, 2).join(', ')} and ${shows.length - 2} more ${shows.length - 2 === 1 ? 'show' : 'shows'}`;
  const eps = totals.episodes ? `${totals.episodes} ${totals.episodes === 1 ? 'episode' : 'episodes'} of ` : '';
  const yrs = totals.first ? ` (${totals.first === totals.last ? totals.first : `${totals.first}–${totals.last}`})` : '';
  return `${name}: ${roles} in ${eps}${showText}${yrs}. Old-time radio credits, characters and episodes.`;
}

const LINK_LABELS = { web_page: 'Web page', sound_clip: 'Sound clip', wikipedia: 'Wikipedia', imdb: 'IMDb', wikidata: 'Wikidata' };
// IMDb first: it is the link most readers want; Wikidata (the evidence for it) after.
const LINK_ORDER = ['imdb', 'wikipedia', 'wikidata'];

/** Outside links worth showing (photo links are image sources, not pages). */
/**
 * A person's other names, split for the page: { bornAs, creditedAs }. Birth names get their own
 * "Born" line; every other displayed alias (stage name, nickname, …) is a name they were credited as.
 */
export function aliasLines(aliases) {
  const list = (aliases || []).filter((a) => a && a.name);
  const isBirth = (a) => /^birth[ _]name$/i.test(a.type || '');
  return { bornAs: list.filter(isBirth).map((a) => a.name), creditedAs: list.filter((a) => !isBirth(a)).map((a) => a.name) };
}

export function outsideLinks(links) {
  return (links || [])
    .filter((l) => l.url && /^https?:\/\//.test(l.url) && l.source !== 'photo_link')
    .map((l, i) => ({ l, i, rank: LINK_ORDER.includes(l.source) ? LINK_ORDER.indexOf(l.source) : LINK_ORDER.length }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map(({ l }) => ({ url: l.url, label: LINK_LABELS[l.source] || l.source.replace(/_/g, ' '), host: new URL(l.url).hostname.replace(/^www\./, '') }));
}

/** First letter for the A–Z index (by sort name, "Morris, Chester" → "M"); '#' for anything else. */
export function indexLetter(sortName) {
  const c = String(sortName || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}

// ---- Biographies may hold a little HTML (<em>, <br>, <p>, <a>) ----

const KEEP = { em: 'em', i: 'em', strong: 'strong', b: 'strong' };
const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const decodeEntities = (t) => t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Plain text: tags removed, <br>/<p> as paragraph breaks. For meta descriptions and JSON-LD. */
export function plainText(html) {
  return decodeEntities(String(html || '')
    .replace(/<\s*br\s*\/?>/gi, '\n\n').replace(/<\/?\s*p\b[^>]*>/gi, '\n\n')
    .replace(/<[^>]*>/g, ''))
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Safe HTML for display: everything escaped except emphasis (<em>, <i>, <strong>, <b>);
 * links keep their text. Returns the text as one string with \n\n between paragraphs.
 */
export function safeInlineHtml(html) {
  const marked = String(html || '')
    .replace(/<\s*br\s*\/?>/gi, '\n\n').replace(/<\/?\s*p\b[^>]*>/gi, '\n\n')
    .replace(/<\s*(\/?)\s*(em|i|strong|b)\b[^>]*>/gi, (_, close, tag) => `\u0001${close}${KEEP[tag.toLowerCase()]}\u0002`)
    .replace(/<[^>]*>/g, '');
  return escapeHtml(decodeEntities(marked))
    .replace(/\u0001(\/?)(em|strong)\u0002/g, '<$1$2>')
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
