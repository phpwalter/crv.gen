// Built-in sample data so pages can be built and reviewed before the database
// is ready (DATA_SOURCE=sample). Mirrors what the crv functions will return.

const genres = [
  { slug: 'adventure', name: 'Adventure' },
  { slug: 'anthology', name: 'Anthology' },
  { slug: 'children', name: 'Children' },
  { slug: 'comedy', name: 'Comedy' },
  { slug: 'detective', name: 'Detective' },
  { slug: 'drama', name: 'Drama' },
  { slug: 'history', name: 'History' },
  { slug: 'horror', name: 'Horror' },
  { slug: 'mystery', name: 'Mystery' },
  { slug: 'science-fiction', name: 'Science Fiction' },
  { slug: 'soap-opera', name: 'Soap Opera', cardAlt: 'Soaps' },   // the card art reads "Soaps"
  { slug: 'variety', name: 'Variety' },
  { slug: 'westerns', name: 'Westerns' },
];

// firstYear/lastYear = what the card art shows. cardAlt overrides when the art differs from title + years.
const shows = [
  { slug: 'boston-blackie', title: 'Boston Blackie', genre: 'detective', firstYear: 1944, lastYear: 1950 },
  { slug: 'escape', title: 'Escape', genre: 'adventure', firstYear: 1947, lastYear: 1954 },
  { slug: 'sam-spade', title: 'The Adventures of Sam Spade, Detective', genre: 'detective', firstYear: 1942, lastYear: 1961 },
  { slug: 'suspense', title: 'Suspense', genre: 'mystery', firstYear: 1942, lastYear: 1962 },
  { slug: 'the-shadow', title: 'The Shadow', genre: 'mystery', firstYear: 1930, lastYear: 1954 },
  { slug: 'the-whistler', title: 'The Whistler', genre: 'mystery', firstYear: 1942, lastYear: 1955 },
  { slug: 'x-minus-one', title: 'X Minus One', genre: 'science-fiction', firstYear: 1955, lastYear: 1958 },
];

export default {
  async genres() { return genres; },
  async shows() { return shows; },
  async stats() { return { showCount: 214, episodeCount: 5370, firstDecade: 1930, lastDecade: 1950 }; },
};
