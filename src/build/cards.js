// Shared helpers for pages that show show and genre cards.
import { showCard, genreCard } from '../images/cards.js';

export const showAlt = (s) => s.cardAlt || `${s.title}, ${s.firstYear}–${s.lastYear}`;
export const genreAlt = (g) => g.cardAlt || g.name;

// A–Z ignoring a leading "The", "A" or "An" ("The Shadow" sorts under S).
export const sortTitle = (t) => t.replace(/^(the|a|an)\s+/i, '').toLowerCase();

/** Shows with their card image (img is null when there's no art yet: the template draws a text card). */
export async function withShowCards(shows) {
  const out = [];
  for (const s of shows) out.push({ ...s, img: await showCard(s), alt: showAlt(s), sortKey: sortTitle(s.title) });
  return out;
}

/** Genres with their card image (null when there's no art yet). */
export async function withGenreCards(genres) {
  const out = [];
  for (const g of genres) out.push({ ...g, img: await genreCard(g), alt: genreAlt(g) });
  return out;
}
