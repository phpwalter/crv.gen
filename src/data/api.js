// Data from the crv.api server (DATA_SOURCE=api). The generator is an ordinary
// API client: it never connects to the database, and uses its own key
// (CRV_API_KEY, read + build scopes) like any outside user.
//
// Returns the same shapes as sample.js, so the page builders don't change.
const MAX_RETRIES = 3;

/** 26 character names on Escape are stored with a garbled apostrophe. Once crv.db V0147 has corrected them, this can go. */
const apostrophes = (data) => JSON.parse(JSON.stringify(data).replaceAll('â€™', "'"));

export function createApiProvider({ url, key, fetchImpl = globalThis.fetch, sleep = defaultSleep } = {}) {
  if (!url || !key) {
    throw new Error('DATA_SOURCE=api needs CRV_API_URL and CRV_API_KEY in .env');
  }
  const base = url.replace(/\/+$/, '');
  const cache = new Map();

  async function get(path, attempt = 0) {
    let res;
    try {
      res = await fetchImpl(base + path, { headers: { 'X-API-Key': key, Accept: 'application/json' } });
    } catch (err) {
      throw new Error(`Can't reach the API at ${base} (${err.cause?.code || err.message}). Is crv.api running?`);
    }
    if (res.status === 429 && attempt < MAX_RETRIES) {
      const wait = Math.min(parseInt(res.headers.get('retry-after') || '5', 10), 60);
      await sleep(wait * 1000);
      return get(path, attempt + 1);
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      throw Object.assign(new Error(`API ${res.status} for ${path}: ${body?.error?.message || res.statusText}`), { status: res.status });
    }
    return body;
  }

  // Every page of a list endpoint (follows meta.next_offset).
  async function all(path, pageSize = 1000) {
    const sep = path.includes('?') ? '&' : '?';
    const items = [];
    let offset = 0;
    while (offset !== null) {
      const body = await get(`${path}${sep}limit=${pageSize}&offset=${offset}`);
      items.push(...body.data);
      offset = body.meta?.next_offset ?? null;
    }
    return items;
  }

  function once(name, load) {
    if (!cache.has(name)) cache.set(name, load());
    return cache.get(name);
  }

  const provider = {
    // Site genres: those with an intro or at least one show. Episode-only
    // genres (Suspense, Romance, ...) have neither and get no page.
    genres: () => once('genres', async () => (await get('/genres')).data
      .filter((g) => g.description || g.show_count > 0)
      .map((g) => ({ slug: g.slug, name: g.name, intro: g.description || '', showCount: g.show_count }))),

    shows: () => once('shows', async () => (await all('/shows')).map(originalRun).map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      sortTitle: s.sort_title,
      genre: s.genre?.slug ?? null,
      format: s.format,
      description: s.description,
      firstYear: year(s.first_aired?.date),
      lastYear: year(s.last_aired?.date),
      episodes: s.episodes,
    }))),

    // One show: full record, every episode (paged by the API), cast and crew.
    showDetail: (slug) => once(`show:${slug}`, async () => originalRun((await get(`/shows/${encodeURIComponent(slug)}`)).data)),
    showEpisodes: (slug) => once(`episodes:${slug}`, () => all(`/shows/${encodeURIComponent(slug)}/episodes?sort=number`)),
    // Every full episode record of a show (500 per call), for episode pages.
    showEpisodeDetails: async (slug) => apostrophes(await all(`/shows/${encodeURIComponent(slug)}/episodes?detail=full`, 500)),
    // A show's own browse categories (with counts), and every episode's categories.
    showCategories: (slug) => once(`categories:${slug}`, async () => (await get(`/shows/${encodeURIComponent(slug)}/categories`)).data),
    showEpisodeCategories: (slug) => once(`episode-categories:${slug}`, async () => (await get(`/shows/${encodeURIComponent(slug)}/episode-categories`)).data),
    // Episodes first aired on a month and day ("01-14"), any year. Never cached: it is "today".
    onThisDay: async (slug, monthDay) => (await get(`/shows/${encodeURIComponent(slug)}/on-this-day/${monthDay}`)).data,
    // A show's character portraits (filed under the show's characters folder in crv.assets).
    showCharacterPortraits: (slug) => once(`character-portraits:${slug}`, async () => (await get(`/shows/${encodeURIComponent(slug)}/character-portraits`)).data),
    episode: (id) => once(`episode:${id}`, async () => apostrophes((await get(`/episodes/${id}`)).data)),
    showPeople: (slug) => once(`people:${slug}`, async () => apostrophes((await get(`/shows/${encodeURIComponent(slug)}/people`)).data)),
    // Lifetime plays and rank per episode. A 404 means no stats, so no counts on the pages; any other error stops the build.
    showPlays: (slug) => once(`plays:${slug}`, async () => {
      try {
        const body = await get(`/shows/${encodeURIComponent(slug)}/plays`);
        return { episodes: body.data || [], meta: body.meta || {} };
      } catch (err) {
        if (err.status !== 404) throw err;
        return { episodes: [], meta: {} };
      }
    }),

    // Ids of the show's episodes with a stream that plays (the last stream check did not mark it broken).
    // A 404 means none, like the plays; any other error stops the build rather than publish pages without players.
    showStreams: (slug) => once(`streams:${slug}`, async () => {
      try {
        return new Set(((await get(`/shows/${encodeURIComponent(slug)}/streams`)).data || []).map(Number));
      } catch (err) {
        if (err.status !== 404) throw err;
        return new Set();
      }
    }),

    // Every person (summary), and one person's full record.
    people: () => once('people', () => all('/people')),
    personDetail: (slug) => once(`person:${slug}`, async () => (await get(`/people/${encodeURIComponent(slug)}`)).data),

    stats: () => once('stats', async () => {
      const [stats, shows] = [(await get('/stats')).data, await provider.shows()];
      const years = shows.flatMap((s) => [s.firstYear, s.lastYear]).filter(Boolean);
      return {
        showCount: stats.shows,
        episodeCount: stats.episodes,
        peopleCount: stats.people,
        playCount: Number(stats.plays) || 0,
        firstDecade: years.length ? Math.floor(Math.min(...years) / 10) * 10 : null,
        lastDecade: years.length ? Math.floor(Math.max(...years) / 10) * 10 : null,
      };
    }),
  };
  return provider;
}

/** A show with its original run as its air dates, where the database has one: later revivals are left out. */
function originalRun(show) {
  return show.original_first_aired
    ? { ...show, first_aired: show.original_first_aired, last_aired: show.original_last_aired }
    : show;
}

function year(date) {
  const y = date ? parseInt(String(date).slice(0, 4), 10) : NaN;
  return Number.isFinite(y) ? y : null;
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
