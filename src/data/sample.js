// Built-in sample data so pages can be built and reviewed before the database
// is ready (DATA_SOURCE=sample). Mirrors what the crv functions will return.

// intro: draft text for each genre page (to be edited; moves to the database later).
const genres = [
  { slug: 'adventure', name: 'Adventure', intro: 'Jungle treks, sea voyages and narrow escapes. Adventure radio sent listeners to places they would never see, carried along by music, sound effects and fast-talking heroes.' },
  { slug: 'anthology', name: 'Anthology', intro: 'A new story, a new cast and often a famous guest star every week. Anthology series adapted novels, films and original plays, and gave radio some of its most ambitious drama.' },
  { slug: 'children', name: 'Children', intro: 'Fairy tales, serials and sing-alongs made for young listeners. These programs filled the after-school hours and Saturday mornings of generations of children.' },
  { slug: 'comedy', name: 'Comedy', intro: 'Sitcoms, comedians and the running gags the whole country quoted the next day. Radio comedy built many of the stars who later carried their shows to television.' },
  { slug: 'detective', name: 'Detective', intro: 'Private eyes, police procedurals and gentleman sleuths. Detective radio mixed hard-boiled narration with clues the audience could follow along at home.' },
  { slug: 'drama', name: 'Drama', intro: 'Prestige productions of plays, films and literature, many performed live with full orchestras. Radio drama showed how much a story could do with voices and sound alone.' },
  { slug: 'history', name: 'History', intro: 'News bulletins, wartime coverage and broadcasts that captured history as it happened. These recordings let you hear events the way listeners first heard them.' },
  { slug: 'horror', name: 'Horror', intro: 'Creaking doors, chilling hosts and stories told in the dark. Horror radio relied on the listener\'s imagination, which made every sound more frightening.' },
  { slug: 'mystery', name: 'Mystery', intro: 'Strange tales, sinister narrators and twists you never saw coming. Mystery radio kept audiences guessing with stories of crime, fate and the unexplained, told by voices that became legends.' },
  { slug: 'science-fiction', name: 'Science Fiction', intro: 'Rockets, robots and worlds of tomorrow. Science fiction radio adapted the best writers of its day and imagined futures that still feel close at hand.' },
  { slug: 'soaps', name: 'Soaps', intro: 'Daily serials of love, family and trouble, sponsored by the soap makers that gave the genre its name. Listeners followed these stories for years, and some ran for decades.' },
  { slug: 'variety', name: 'Variety', intro: 'Music, comedy sketches and big-name guests in one show. Variety programs were radio\'s biggest stage, often broadcast live before a studio audience.' },
  { slug: 'westerns', name: 'Westerns', intro: 'Trail rides, lawmen and the open range. Western radio grew from Saturday serials for children into serious drama for adults.' },
];

// firstYear/lastYear = what the card art shows. cardAlt overrides when the art differs from title + years.
const shows = [
  { slug: 'boston-blackie', title: 'Boston Blackie', genre: 'detective', firstYear: 1944, lastYear: 1950 },
  { slug: 'escape', title: 'Escape', genre: 'adventure', firstYear: 1947, lastYear: 1954 },
  { slug: 'sam-spade', title: 'The Adventures of Sam Spade, Detective', genre: 'detective', firstYear: 1946, lastYear: 1951 },
  { slug: 'suspense', title: 'Suspense', genre: 'mystery', firstYear: 1942, lastYear: 1962 },
  { slug: 'the-shadow', title: 'The Shadow', genre: 'mystery', firstYear: 1930, lastYear: 1954 },
  { slug: 'the-whistler', title: 'The Whistler', genre: 'mystery', firstYear: 1942, lastYear: 1955 },
  { slug: 'x-minus-one', title: 'X Minus One', genre: 'science-fiction', firstYear: 1955, lastYear: 1958 },
  // Mystery additions. Years are what each card shows; null where the card shows none.
  { slug: 'agatha-christie', title: 'Agatha Christie', genre: 'mystery', firstYear: null, lastYear: null },
  { slug: 'black-book', title: 'The Black Book', genre: 'mystery', firstYear: 1952, lastYear: 1952 },
  { slug: 'cape-cod-radio-mystery-theater', title: 'Cape Cod Radio Mystery Theater', genre: 'mystery', firstYear: 1982, lastYear: null, cardAlt: 'Cape Cod Radio Mystery Theater, Est. 1982' },
  { slug: 'fear-on-four', title: 'Fear on Four', genre: 'mystery', firstYear: 1988, lastYear: 1999 },
  { slug: 'five-minute-mysteries', title: 'Five Minute Mysteries', genre: 'mystery', firstYear: null, lastYear: null },
  { slug: 'mysterious-traveler', title: 'The Mysterious Traveler', genre: 'mystery', firstYear: 1943, lastYear: 1952 },
  { slug: 'price-of-fear', title: 'The Price of Fear', genre: 'mystery', firstYear: 1973, lastYear: 1983 },
  { slug: 'quiet-please', title: 'Quiet, Please', genre: 'mystery', firstYear: 1947, lastYear: 1949 },
  { slug: 'sealed-book', title: 'The Sealed Book', genre: 'mystery', firstYear: 1945, lastYear: 1945 },
  { slug: 'strange-dr-weird', title: 'The Strange Dr. Weird', genre: 'mystery', firstYear: 1944, lastYear: 1945 },
  { slug: 'suspicion', title: 'Suspicion', genre: 'mystery', firstYear: 1935, lastYear: 1935 },
  { slug: 'the-clock', title: 'The Clock', genre: 'mystery', firstYear: 1946, lastYear: 1948 },
  { slug: 'zero-hour', title: 'Zero Hour', genre: 'mystery', firstYear: 1973, lastYear: 1974 },
];

// Minimal show detail so show pages build without the API.
function sampleDetail(slug) {
  const s = shows.find((x) => x.slug === slug);
  if (!s) return null;
  return {
    show_id: null, slug: s.slug, title: s.title, sort_title: s.title, format: 'Series',
    genres: [genres.find((g) => g.slug === s.genre)?.name].filter(Boolean),
    first_aired: s.firstYear ? `${s.firstYear}-01-01` : null, first_aired_precision: 'year',
    last_aired: s.lastYear ? `${s.lastYear}-01-01` : null, last_aired_precision: 'year',
    description: null, network_runs: [], characters: [], sources: [], completeness: null,
  };
}

export default {
  async genres() { return genres; },
  async shows() { return shows; },
  async showDetail(slug) { return sampleDetail(slug); },
  async showEpisodes() { return []; },
  async showPeople() { return []; },
  async showPlays() { return { episodes: [], meta: {} }; },
  async showStreams() { return new Set(); },
  async showEpisodeDetails() { return []; },
  async showCategories() { return []; },
  async showCharacterPortraits() { return []; },
  async showEpisodeCategories() { return []; },
  async onThisDay() { return []; },
  async episode() { return null; },
  async people() { return []; },
  async personDetail() { return null; },
  async stats() { return { showCount: 214, episodeCount: 5370, firstDecade: 1930, lastDecade: 1950 }; },
};
