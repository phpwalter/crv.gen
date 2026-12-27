// Shared helpers for pages that show show and genre cards.
import { data } from '../data/index.js';
import { showCard, showBanner, genreCard, genreScene } from '../images/cards.js';
import { stock } from '../lib/stock.js';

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
  const db = await data();
  const out = [];
  for (const s of shows) {
    const onHand = s.episodes?.on_hand ?? 0;
    const streams = onHand && db.showStreams ? (await db.showStreams(s.slug)).size : 0;
    out.push({
      ...s, img: await showCard(s), banner: await showBanner(s), scene: await genreScene(s.genre), alt: showAlt(s), sortKey: sortTitle(s.title), years: years(s.firstYear, s.lastYear),
      stock: stock({ logged: s.episodes?.logged ?? 0, onHand, streams }),
    });
  }
  return out;
}

/** Genres with their card image (null when there's no art yet). */
export async function withGenreCards(genres) {
  const out = [];
  for (const g of genres) out.push({ ...g, img: await genreCard(g), alt: genreAlt(g) });
  return out;
}
