// Shared helpers for pages that show show and genre cards.
import { showCard, genreCard } from '../images/cards.js';

// "1946–1951", "1952" (one year), "1982" (start only), '' (none).
export function years(first, last) {
  if (first && last && first !== last) return `${first}–${last}`;
  return String(first || last || '');
}

// Alt text = the card's lettering: title plus the years it shows.
export const showAlt = (s) => s.cardAlt || [s.title, years(s.firstYear, s.lastYear)].filter(Boolean).join(', ');
export const genreAlt = (g) => g.cardAlt || g.name;

// A–Z ignoring a leading "The", "A" or "An" ("The Shadow" sorts under S).
export const sortTitle = (t) => t.replace(/^(the|a|an)\s+/i, '').toLowerCase();

/** Shows with their card image (img is null when there's no art yet: the template draws a text card). */
export async function withShowCards(shows) {
  const out = [];
  for (const s of shows) out.push({ ...s, img: await showCard(s), alt: showAlt(s), sortKey: sortTitle(s.title), years: years(s.firstYear, s.lastYear) });
  return out;
}

/** Genres with their card image (null when there's no art yet). */
export async function withGenreCards(genres) {
  const out = [];
  for (const g of genres) out.push({ ...g, img: await genreCard(g), alt: genreAlt(g) });
  return out;
}
