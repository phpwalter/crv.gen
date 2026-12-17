// The one place episode URLs are made, so show, person and episode pages agree.
//   /shows/<show>/episodes/<nnn>-<title>/   e.g. /shows/escape/episodes/042-three-skeleton-key/
// Untitled episodes are just the number (/episodes/012/); the rare episode without
// a number uses its id (/episodes/id938-the-horse/).
import { slugify } from './slug.js';

export function episodeSlug({ number, title, id }) {
  const t = title && String(title).toLowerCase() !== 'unknown' ? slugify(title) : '';
  const n = number != null && number !== '' ? String(number).padStart(3, '0') : `id${id}`;
  return t ? `${n}-${t}` : n;
}

export function episodePath(showSlug, episode) {
  return `/shows/${showSlug}/episodes/${episodeSlug(episode)}/`;
}
