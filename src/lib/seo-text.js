// Search-result text limits: Google shows about 60 characters of a title and
// about 155–160 of a description before cutting them off.
export const TITLE_MAX = 65;
export const DESCRIPTION_MAX = 155;

/**
 * Shorten text for a meta description: whole sentences if they fit, otherwise
 * cut at a word boundary with an ellipsis.
 */
export function fitDescription(text, max = DESCRIPTION_MAX) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const sentences = t.match(/[^.!?]+[.!?]+/g) ?? [];
  let out = '';
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  if (out.trim().length >= 70) return out.trim();
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—–-]+$/, '') + '…';
}

/** First title that fits, from longest to shortest; if none does, the last one cut at a word. */
export function fitTitle(...candidates) {
  const fit = candidates.find((c) => c.length <= TITLE_MAX);
  if (fit) return fit;
  const last = candidates[candidates.length - 1];
  const cut = last.slice(0, TITLE_MAX - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—–-]+$/, '') + '…';
}
