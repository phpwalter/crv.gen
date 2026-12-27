// The look of a show's own pages: a default for each genre, and one line here for a show that
// should differ. Each look is a `.lk-<name>` block in crv.fe static/css/deco.css.
export const LOOKS = Object.freeze(['comic', 'noir', 'tv', 'gothic', 'western', 'playbill']);

const BY_GENRE = Object.freeze({
  detective: 'noir', mystery: 'noir', adventure: 'comic', children: 'comic', horror: 'gothic',
  comedy: 'tv', variety: 'tv', 'science-fiction': 'tv', westerns: 'western',
});

const BY_SHOW = Object.freeze({
  'captain-midnight': 'tv',
});

export const showLook = ({ slug, genre }) => BY_SHOW[slug] || BY_GENRE[genre] || 'playbill';
