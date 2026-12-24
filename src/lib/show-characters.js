// The Main Characters panel every show page has (Walter, 2026-12-24: "all show pages need to have the same
// pattern"), in the Adventures by Morse pattern: up to six characters near the top of the page, each with
// its portrait, description and who played them, and "All N characters" to a full list when there are more.
// Adventure-layout shows build theirs from episode records (feature-adventure.js); every other show from
// the show's characters and its cast.

export const MAIN_CHARACTERS = 6;

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * { main, all, total, href } for a show page and its characters page.
 * `characters`: the show record's characters [{ character_id, name, description, is_main }].
 * `people`: /shows/{slug}/people rows; performers whose `characters` name a character played it.
 * `portraits`: character id -> { large, small } (characterPortraits). `listHref`: the full list's URL.
 * Main characters come first, then those with the most players credited, then any with a portrait or a
 * description, then the show's own order. Episode counts aren't known per character here, so none are shown.
 */
export function characterPanel({ characters = [], people = [], portraits = new Map(), listHref = null }) {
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
  const all = characters.filter((c) => c && c.name).map((c, i) => {
    const playedBy = (players.get(norm(c.name)) || []).sort((a, b) => b.episodes - a.episodes || a.name.localeCompare(b.name));
    return {
      id: c.character_id, name: c.name, text: c.description || '', isMain: Boolean(c.is_main),
      portrait: portraits.get(c.character_id) || null, playedBy, uncredited: 0, mentioned: 0, line: '',
      anchor: `c${c.character_id ?? i}`, order: i,
    };
  });
  const ranked = [...all].sort((a, b) => (b.isMain - a.isMain) || (b.playedBy.length - a.playedBy.length)
    || (Boolean(b.portrait) - Boolean(a.portrait)) || (Boolean(b.text) - Boolean(a.text)) || a.order - b.order);
  const href = all.length > MAIN_CHARACTERS ? listHref : null;
  for (const c of ranked) c.href = href ? `${href}#${c.anchor}` : null;
  return { main: ranked.slice(0, MAIN_CHARACTERS), all: ranked, total: all.length, href };
}
