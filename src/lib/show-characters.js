// The Main Characters panel and character pages every show has (Walter, 2026-12-24: "all show pages need to
// have the same pattern"; "the characters in adventures-by-morse have links to character pages. none of the
// other shows have the same features"), in the Adventures by Morse pattern: up to six main characters near
// the top of the show page, each linked to a page of its own (portrait, description, who played them, the
// episodes they are in), and "All N characters" to the show's Characters page, where everyone else has an
// entry. Adventure-layout shows build theirs in feature-adventure.js; every other show uses this.

import { slugify } from './slug.js';

export const MAIN_CHARACTERS = 6;

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * { main, all, total, href, pagesByName } for a show page, its Characters page and its character pages.
 * `characters`: the show record's characters [{ character_id, name, description, is_main }].
 * `people`: /shows/{slug}/people rows; performers whose `characters` name a character played it.
 * `index`: characterIndex() entries (from episode records) where the show has them: per-character
 *   episodes and who played them in each, with counts. Without one, players come from the cast, uncounted.
 * `portraits`: character id -> { large, small } (characterPortraits). `base`: the Characters page URL.
 * Order: main characters, then most episodes, most players, a portrait, a description, the show's order.
 * The first six (the panel) have pages of their own at base + slug; the rest link to their entry.
 */
export function characterPanel({ characters = [], people = [], index = [], portraits = new Map(), base = null }) {
  const players = new Map();
  for (const p of people) {
    if (!p.role?.performer) continue;
    for (const ch of p.characters || []) {
      const k = norm(ch);
      if (!players.has(k)) players.set(k, []);
      const list = players.get(k);
      if (!list.some((x) => x.name === p.name)) list.push({ name: p.name, href: p.slug ? `/people/${p.slug}/` : null, count: null, episodes: p.episodes || 0 });
    }
  }
  const byId = new Map(index.map((x) => [x.id, x]));
  const used = new Set();
  const all = characters.filter((c) => c && c.name).map((c, i) => {
    const x = byId.get(c.character_id);
    const cast = (players.get(norm(c.name)) || []).sort((a, b) => b.episodes - a.episodes || a.name.localeCompare(b.name));
    // Who played them: counted from the episodes where logged, plus anyone credited only on the show.
    const counted = x ? x.playedBy.map((p) => ({ ...p })) : [];
    const playedBy = [...counted, ...cast.filter((p) => !counted.some((q) => q.name === p.name))];
    let slug = slugify(c.name) || `character-${c.character_id ?? i}`;
    if (used.has(slug)) slug = `${slug}-${c.character_id ?? i}`;
    used.add(slug);
    return {
      id: c.character_id, name: c.name, slug, text: c.description || '', isMain: Boolean(c.is_main),
      portrait: portraits.get(c.character_id) || null, playedBy,
      episodes: x ? x.episodes : [], count: x ? x.count : 0, line: x && x.count ? x.line : '',
      uncredited: x ? x.uncredited : 0, mentioned: x ? x.mentioned : 0, mentionedOnly: Boolean(x?.mentionedOnly),
      anchor: `c${c.character_id ?? i}`, order: i,
    };
  });
  const ranked = [...all].sort((a, b) => (b.isMain - a.isMain) || (b.count - a.count) || (b.playedBy.length - a.playedBy.length)
    || (Boolean(b.portrait) - Boolean(a.portrait)) || (Boolean(b.text) - Boolean(a.text)) || a.order - b.order);
  const main = ranked.slice(0, MAIN_CHARACTERS);
  const pagesByName = new Map();
  for (const c of ranked) {
    const own = base && main.includes(c);
    c.page = own ? `${base}${c.slug}/` : null;
    c.href = own ? c.page : (base ? `${base}#${c.anchor}` : null);
    if (own) pagesByName.set(c.name, c.page);
  }
  return { main, all: ranked, total: all.length, href: base, pagesByName };
}
