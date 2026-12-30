// The API data source maps API responses to the shapes the page builders use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApiProvider } from '../src/data/api.js';

function fakeApi(routes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, key: init.headers['X-API-Key'] });
    const path = url.replace('http://api.test/v1', '');
    const handler = routes[path.split('?')[0]];
    if (!handler) return response(404, { error: { status: 404, message: 'no route' } });
    const out = handler(new URL(url).searchParams);
    return out instanceof Response ? out : response(200, out);
  };
  return { fetchImpl, calls };
}

function response(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

const shows = Array.from({ length: 3 }, (_, i) => ({
  id: i + 1, slug: `show-${i + 1}`, title: `Show ${i + 1}`, sort_title: `Show ${i + 1}`, format: 'Series',
  genre: i === 2 ? null : { name: 'Mystery', slug: 'mystery' }, description: null,
  first_aired: { date: `19${40 + i}-01-05`, precision: 'day' }, last_aired: i === 0 ? null : { date: '1962-09-30', precision: 'day' },
  episodes: { produced: 10, logged: 5, on_hand: 2 },
}));

const routes = {
  '/genres': () => ({ data: [
    { id: 9, name: 'Mystery', slug: 'mystery', description: 'Strange tales.', show_count: 2 },
    { id: 10, name: 'Suspense', slug: 'suspense', description: null, show_count: 0 },
    { id: 17, name: 'Soaps', slug: 'soaps', description: 'Daily serials.', show_count: 0 },
  ] }),
  // Two pages of two shows: checks that next_offset is followed.
  '/shows': (q) => {
    const offset = Number(q.get('offset'));
    const page = shows.slice(offset, offset + 2);
    return { data: page, meta: { total: shows.length, next_offset: offset + 2 < shows.length ? offset + 2 : null } };
  },
  '/stats': () => ({ data: { shows: 137, episodes: 3976, people: 930 } }),
};

test('genres: site genres only, intro from description', async () => {
  const { fetchImpl, calls } = fakeApi(routes);
  const api = createApiProvider({ url: 'http://api.test/v1/', key: 'crv_TEST0000_x', fetchImpl });
  assert.deepEqual((await api.genres()).map((g) => [g.slug, g.intro]), [['mystery', 'Strange tales.'], ['soaps', 'Daily serials.']]);
  assert.equal(calls[0].key, 'crv_TEST0000_x');
});

test('shows: every page, years from dates, genre slug', async () => {
  const { fetchImpl, calls } = fakeApi(routes);
  const api = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl });
  const list = await api.shows();
  assert.equal(list.length, 3);
  assert.equal(calls.filter((c) => c.url.includes('/shows')).length, 2);
  assert.deepEqual(list[0], {
    id: 1, slug: 'show-1', title: 'Show 1', sortTitle: 'Show 1', genre: 'mystery', format: 'Series', description: null,
    firstYear: 1940, lastYear: null, episodes: { produced: 10, logged: 5, on_hand: 2 },
  });
  assert.equal(list[2].genre, null);
  await api.shows();
  assert.equal(calls.filter((c) => c.url.includes('/shows')).length, 2, 'cached');
});

test('the original run replaces the air dates where there is one, in the list and the detail', async () => {
  const run = (first, last) => ({ first_aired: '1951-05-28', last_aired: '1972-10-05', original_first_aired: first, original_last_aired: last });
  const listed = (first, last) => Object.fromEntries(Object.entries(run(first, last)).map(([k, date]) => [k, date && { date, precision: 'day' }]));
  const { fetchImpl } = fakeApi({
    '/shows': () => ({ data: [{ ...shows[0], ...listed('1951-05-28', '1960-01-28') }, { ...shows[1], ...listed(null, null) }], meta: { next_offset: null } }),
    '/shows/goon-show': () => ({ data: run('1951-05-28', '1960-01-28') }),
    '/shows/suspense': () => ({ data: run(null, null) }),
  });
  const api = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl });
  assert.deepEqual((await api.shows()).map((s) => s.lastYear), [1960, 1972]);
  assert.equal((await api.showDetail('goon-show')).last_aired, '1960-01-28');
  assert.equal((await api.showDetail('suspense')).last_aired, '1972-10-05');
});

test('stats: counts from the API, decades from show years', async () => {
  const { fetchImpl } = fakeApi(routes);
  const api = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl });
  assert.deepEqual(await api.stats(), { showCount: 137, episodeCount: 3976, peopleCount: 930, playCount: 0, firstDecade: 1940, lastDecade: 1960 });
});

test('429 waits for Retry-After and tries again', async () => {
  let n = 0;
  const waits = [];
  const { fetchImpl } = fakeApi({ ...routes, '/genres': () => (n++ === 0 ? response(429, { error: { status: 429, message: 'slow down' } }, { 'retry-after': '2' }) : routes['/genres']()) });
  const api = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl, sleep: async (ms) => waits.push(ms) });
  assert.equal((await api.genres()).length, 2);
  assert.deepEqual(waits, [2000]);
});

test('errors name the endpoint and the API message', async () => {
  const { fetchImpl } = fakeApi({ '/genres': () => response(403, { error: { status: 403, message: 'API key does not allow "read"' } }) });
  const api = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl });
  await assert.rejects(api.genres(), /API 403 for \/genres: API key does not allow "read"/);
});

test('plays and streams: 404 means none, any other error is passed on', async () => {
  const none = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl: fakeApi({}).fetchImpl });
  assert.deepEqual(await none.showPlays('x'), { episodes: [], meta: {} });
  assert.equal((await none.showStreams('x')).size, 0);
  const down = () => response(500, { error: { status: 500, message: 'down' } });
  const broken = createApiProvider({ url: 'http://api.test/v1', key: 'k', fetchImpl: fakeApi({ '/shows/x/plays': down, '/shows/x/streams': down }).fetchImpl });
  await assert.rejects(broken.showPlays('x'), /API 500/);
  await assert.rejects(broken.showStreams('x'), /API 500/);
});

test('needs a URL and a key', () => {
  assert.throws(() => createApiProvider({ url: 'http://api.test/v1', key: '' }), /CRV_API_KEY/);
});
