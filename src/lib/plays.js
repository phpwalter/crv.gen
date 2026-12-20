// Lifetime play counts (stats.episode_total, via GET /v1/shows/{slug}/plays).
// Counts and ranks are shown only from PLAY_THRESHOLD plays up, so a young site never shows "3 plays".

export const PLAY_THRESHOLD = 25;
export const MOST_PLAYED = 5;

/** 940, 1,185, 9,999, 15K, 1.2M: exact below 10,000, then rounded down, so a count is never overstated. */
export function compactCount(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  if (v < 10_000) return v.toLocaleString('en-US');
  if (v < 1_000_000) return `${Math.floor(v / 1000)}K`;
  const m = v / 1_000_000;
  return `${m < 10 ? (Math.floor(m * 10) / 10).toFixed(1).replace(/\.0$/, '') : Math.floor(m)}M`;
}

/** K and M shorthand, rounded down: 940, 5.8K, 58K, 1.2M. For a show's total plays. */
export function shortCount(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  const one = (x, unit) => `${x < 10 ? (Math.floor(x * 10) / 10).toFixed(1).replace(/\.0$/, '') : Math.floor(x)}${unit}`;
  if (v < 1000) return String(v);
  if (v < 1_000_000) return one(v / 1000, 'K');
  return one(v / 1_000_000, 'M');
}

/**
 * One show's play counts, ready for the pages.
 * input: the API's { episodes: [{ id, number, title, plays, rank, site_rank }], meta } (a bare array works too).
 * Ranks (in the show and on the site) only exist for 25+ plays.
 */
export function playIndex(input = [], { threshold = PLAY_THRESHOLD } = {}) {
  const rows = Array.isArray(input) ? input : (input.episodes || []);
  const meta = Array.isArray(input) ? {} : (input.meta || {});
  const byId = new Map();
  let total = 0;
  let played = 0;
  for (const r of rows) {
    const plays = Number(r.plays) || 0;
    total += plays;
    if (plays > 0) played += 1;
    const shown = plays >= threshold;
    byId.set(r.id, {
      plays,
      shown,
      label: shown ? compactCount(plays) : null,
      rank: shown && r.rank ? r.rank : null,
      siteRank: shown && r.site_rank ? r.site_rank : null,
    });
  }
  const top = rows
    .filter((r) => r.rank && Number(r.plays) >= threshold)
    .sort((a, b) => a.rank - b.rank || b.plays - a.plays)
    .slice(0, MOST_PLAYED)
    .map((r) => r.id);
  return {
    byId, total, played, top,
    shown: total >= threshold,
    siteRank: total >= threshold && meta.site_rank ? meta.site_rank : null,
    rankedShows: meta.site_ranked_shows || 0,
  };
}

const n = (x) => Number(x).toLocaleString('en-US');

/** The episode page's Plays fact: the count, then its rank in the show and on the site. */
export function episodePlayFact(entry, { showTitle, showSlug }) {
  if (!entry || !entry.shown) return null;
  const notes = [];
  if (entry.rank) notes.push({ text: `#${n(entry.rank)} in ${showTitle}`, href: `/shows/${showSlug}/#${entry.rank <= MOST_PLAYED ? 'most-played' : 'episodes-title'}` });
  if (entry.siteRank) notes.push({ text: `#${n(entry.siteRank)} on the site` });
  return { label: 'Plays', value: entry.label, notes };
}

/** The show page's Site rank fact: the show's rank among all shows by lifetime plays. */
export function showRankFact(index) {
  if (!index?.siteRank) return null;
  return { label: 'Site rank', value: `#${n(index.siteRank)}`, notes: index.rankedShows ? [{ text: `of ${n(index.rankedShows)} shows` }] : [] };
}

/** schema.org play count for an episode's JSON-LD (only when it is shown on the page). */
export function listenCounter(entry) {
  if (!entry || !entry.shown) return null;
  return { '@type': 'InteractionCounter', interactionType: { '@type': 'ListenAction' }, userInteractionCount: entry.plays };
}
