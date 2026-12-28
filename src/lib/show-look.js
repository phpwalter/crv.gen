// The look of a show's own pages: a default for each genre, and one line here for a show that
// should differ. Each look is a style sheet in crv.fe static/css/looks, for the show page itself,
// and a `.lk-<name>` block in static/css/deco.css for the pages not yet on the fixed structure.
export const LOOKS = Object.freeze(['comic', 'noir', 'tv', 'gothic', 'western', 'playbill', 'mystery', 'jungle', 'parlor', 'harbor']);

const BY_GENRE = Object.freeze({
  detective: 'noir', mystery: 'noir', adventure: 'comic', children: 'comic', horror: 'gothic',
  comedy: 'tv', variety: 'tv', 'science-fiction': 'tv', westerns: 'western',
});

const BY_SHOW = Object.freeze({
  'captain-midnight': 'tv',
  // The four shows with their own page design keep their own colors on every page.
  'cbs-radio-mystery-theater': 'mystery',
  'adventures-by-morse': 'jungle',
  'adventures-of-topper': 'parlor',
  'bold-venture': 'harbor',
});

export const showLook = ({ slug, genre }) => BY_SHOW[slug] || BY_GENRE[genre] || 'playbill';
