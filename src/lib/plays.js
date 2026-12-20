// Lifetime play counts (stats.episode_total, via GET /v1/shows/{slug}/plays).
// Counts and ranks are shown only from PLAY_THRESHOLD plays up, so a young site never shows "3 plays".

export const PLAY_THRESHOLD = 25;
export const MOST_PLAYED = 5;

/** 940, 1.2K, 15K, 1.2M: rounded down, so a count is never overstated. */
export function compactCount(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  const fmt = (x, unit) => {
    const s = x < 10 ? (Math.floor(x * 10) / 10).toFixed(1).replace(/\.0$/, '') : String(Math.floor(x));
    return `${s}${unit}`;
  };
  if (v < 1000) return String(v);
  if (v < 1_000_000) return fmt(v / 1000, 'K');
  return fmt(v / 1_000_000, 'M');
}

/**
 * One show's play counts, ready for the pages.
 * rows: [{ id, number, title, plays, rank }] from the API (rank only for 25+ plays).
 */
export function playIndex(rows = [], { threshold = PLAY_THRESHOLD } = {}) {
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
    });
  }
  const top = rows
    .filter((r) => r.rank && Number(r.plays) >= threshold)
    .sort((a, b) => a.rank - b.rank || b.plays - a.plays)
    .slice(0, MOST_PLAYED)
    .map((r) => r.id);
  return { byId, total, played, top, shown: total >= threshold };
}

/** The episode-page line: "1.2K plays · #4 most played Escape episode". */
export function episodePlayLine(entry, { showTitle, showSlug }) {
  if (!entry || !entry.shown) return null;
  return {
    label: `${entry.label} plays`,
    rank: entry.rank,
    rankLabel: entry.rank ? `#${entry.rank} most played ${showTitle} episode` : null,
    rankHref: entry.rank ? `/shows/${showSlug}/#${entry.rank <= MOST_PLAYED ? 'most-played' : 'episodes-title'}` : null,
  };
}

/** schema.org play count for an episode's JSON-LD (only when it is shown on the page). */
export function listenCounter(entry) {
  if (!entry || !entry.shown) return null;
  return { '@type': 'InteractionCounter', interactionType: { '@type': 'ListenAction' }, userInteractionCount: entry.plays };
}
