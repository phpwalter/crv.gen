// URL slug helpers. Lowercase, ASCII, hyphen-separated.

export function slugify(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')   // strip accents
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')               // "Ellery's" -> "ellerys"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Episode URLs: see episode-url.js.

// URL slug for a person: first-last ("chester-morris").
export function personSlug(firstName, lastName) {
  return slugify([firstName, lastName].filter(Boolean).join(' '));
}

// Master image folder for a person: last-first ("morris-chester").
export function personFolder(firstName, lastName) {
  return slugify([lastName, firstName].filter(Boolean).join(' '));
}
