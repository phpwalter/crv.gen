// The episode player: a play button where the episode has a stream that plays, otherwise a
// switched-off player that says why (static/js/player.js asks the API for the stream on Play).
import { config } from '../config.js';

/**
 * { player, off } for an episode page. `streams` is the show's set of playable episode ids.
 * player: what partials/player.njk needs; off: the note for the switched-off player.
 */
export function episodePlayer({ episodeId, survives = null, streams = new Set(), key = config.player.key, apiUrl = config.player.apiUrl }) {
  if (key && streams.has(Number(episodeId))) return { player: { episodeId, apiUrl, key }, off: null };
  return { player: null, off: survives === false ? 'No recording is known to survive' : 'Not available to play yet' };
}
