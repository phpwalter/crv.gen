#!/usr/bin/env node
// crv.gen command line.
//   build                full site build (static files, images, pages, robots.txt, sitemap);
//                        removes pages of people no longer on file
//   people [slug …]      person pages (all, or the ones named); also removes pages of people no longer on file
//   home                 rebuild index.html and the genre pages
//   search               rebuild the search page and its index
//   design               the design site: home, genres and the shows in design.json
//   design full [slug …] the same, with the episode, people and character pages of all those shows, or the ones named
//   design voices        the same as design, after picking eight other actors for the home page
//   queue                process the database rebuild queue
//   images               regenerate published images from crv.assets
//   serve                local preview server for the built site
//   config               print the resolved configuration (password hidden)
//   today                rebuild featured show pages (daily "Years Ago Today")
//   new-show <genre> "Name" …  create crv.assets/shows/<genre>/<slug> folders

const command = process.argv[2] ?? 'help';

const commands = {
  async config() {
    const { config } = await import('./config.js');
    const safe = { ...config, api: { ...config.api, key: config.api.key ? config.api.key.slice(0, 12) + '…' : '' } };
    console.log(JSON.stringify(safe, null, 2));
  },

  // npm run new-show -- <genre> "Show Name" ["Another Show" …]
  async 'new-show'() {
    const [genre, ...names] = process.argv.slice(3);
    if (!genre || !names.length) throw new Error('Usage: npm run new-show -- <genre> "Show Name" ["Another Show" …]');
    const [{ config }, { slugify }, fs, path] = await Promise.all([
      import('./config.js'), import('./lib/slug.js'), import('node:fs/promises'), import('node:path'),
    ]);
    for (const name of names) {
      const dir = path.join(config.paths.assetsMaster, 'shows', slugify(genre), slugify(name));
      await fs.mkdir(dir, { recursive: true });
      console.log(`${name} -> ${dir}`);
    }
  },

  async build() {
    const started = Date.now();
    const { copyStatic } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildHome } = await import('./build/home.js');
    const { buildSearch } = await import('./build/search.js');
    const { writeRobots, writeSitemap } = await import('./seo/robots.js');
    const { config } = await import('./config.js');

    const assets = await copyStatic();
    console.log('static   → assets/');
    const images = await siteImages();
    console.log('images   → assets/img/site/');
    const home = await buildHome({ siteImages: images, assets });
    console.log(`home     → index.html (${home.date})`);
    const { buildGenrePages, buildGenreIndex } = await import('./build/genres.js');
    const genreIndex = await buildGenreIndex({ siteImages: images, assets });
    const genrePages = await buildGenrePages({ siteImages: images, assets });
    console.log(`genres   → genre/ and ${genrePages.length} genre pages`);
    const { buildShowIndex, buildShowPages } = await import('./build/shows.js');
    const showIndex = await buildShowIndex({ siteImages: images, assets });
    const showPages = await buildShowPages({ siteImages: images, assets });
    console.log(`shows    → shows/ and ${showPages.length} show pages (${showPages.filter((p) => p.noindex).length} kept out of search)`);
    const search = await buildSearch({ siteImages: images, assets });
    console.log(`search   → search/ and assets/search.json (${search.shows} shows, ${search.episodes} episodes)`);
    const { buildCurate } = await import('./build/curate.js');
    await buildCurate({ siteImages: images, assets });
    console.log('curate   → curate/');
    const { buildNotices } = await import('./build/notices.js');
    await buildNotices({ siteImages: images, assets });
    console.log('notices  → about/, help/, contact/, terms/, privacy/, cookies/');
    const { buildEpisodePages } = await import('./build/episodes.js');
    const episodePages = await buildEpisodePages({ siteImages: images, assets });
    console.log(`episodes → ${episodePages.length} episode pages (${episodePages.filter((p) => p.noindex).length} kept out of search)`);
    const { buildPeopleIndex, buildPersonPages } = await import('./build/people.js');
    const peopleIndex = await buildPeopleIndex({ siteImages: images, assets });
    const personPages = await buildPersonPages({ siteImages: images, assets });
    console.log(`people   → people/ and ${personPages.length} person pages (${personPages.filter((p) => p.noindex).length} kept out of search)`);
    const { prunePersonPages } = await import('./build/prune.js');
    const { data } = await import('./data/index.js');
    const pruned = await prunePersonPages({ active: (await (await data()).people()).map((p) => p.slug) });
    if (pruned.length) console.log(`people   → removed ${pruned.length} page(s) for people no longer on file: ${pruned.join(', ')}`);
    await writeRobots();
    await writeSitemap([
      { path: '/', images: [config.siteUrl + images.hero.src] },
      ...genreIndex,
      ...genrePages.filter((p) => !p.noindex),
      ...showIndex,
      ...showPages.filter((p) => !p.noindex),
      ...peopleIndex,
      ...personPages.filter((p) => !p.noindex),
      ...episodePages.filter((p) => !p.noindex),
    ]);
    console.log('seo      → robots.txt, sitemap.xml');
    console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s → ${config.paths.output}`);
  },

  // npm run shows -- [slug …]: rebuild show pages only (all, or the ones named).
  async shows() {
    const { assetUrls } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildShowIndex, buildShowPages } = await import('./build/shows.js');
    const only = process.argv.slice(3);
    const images = await siteImages();
    const assets = await assetUrls();
    if (!only.length) await buildShowIndex({ siteImages: images, assets });
    const pages = await buildShowPages({ siteImages: images, assets, only: only.length ? only : null });
    console.log(`${pages.length} show pages rebuilt${only.length ? '' : ' and the A–Z list'}`);
  },

  // npm run today: rebuild the featured show pages that change daily ("Years Ago Today", featured serial).
  // Run it just after midnight (site time zone), e.g. from Windows Task Scheduler.
  async today() {
    const { assetUrls } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildShowPages } = await import('./build/shows.js');
    const { loadFeature } = await import('./build/feature.js');
    const { withShowCards } = await import('./build/cards.js');
    const { data } = await import('./data/index.js');
    const slugs = [];
    for (const card of await withShowCards(await (await data()).shows())) {
      const f = await loadFeature(card);
      if (f?.anniversary || f?.daily) slugs.push(card.slug);
    }
    if (!slugs.length) { console.log('No featured show pages change daily.'); return; }
    const pages = await buildShowPages({ siteImages: await siteImages(), assets: await assetUrls(), only: slugs });
    console.log(`today    → ${slugs.join(', ')} (${pages.length} pages)`);
  },

  // npm run build:people [-- slug …]: rebuild person pages only (all, or the ones named).
  async people() {
    const { assetUrls } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildPeopleIndex, buildPersonPages } = await import('./build/people.js');
    const only = process.argv.slice(3);
    const images = await siteImages();
    const assets = await assetUrls();
    if (!only.length) await buildPeopleIndex({ siteImages: images, assets });
    const pages = await buildPersonPages({ siteImages: images, assets, only: only.length ? only : null });
    console.log(`${pages.length} person pages rebuilt${only.length ? '' : ' and the A–Z list'}`);
    // Pages for people no longer on file: all of them on a full run, the named ones on a named run.
    const { prunePersonPages } = await import('./build/prune.js');
    const { data } = await import('./data/index.js');
    const active = (await (await data()).people()).map((p) => p.slug);
    const pruned = await prunePersonPages({ active, only: only.length ? only : null });
    if (pruned.length) console.log(`removed ${pruned.length} page(s) for people no longer on file: ${pruned.join(', ')}`);
  },

  // npm run build:episodes [-- show-slug …]: rebuild episode pages only (all shows, or the ones named).
  async episodes() {
    const { assetUrls } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildEpisodePages } = await import('./build/episodes.js');
    const only = process.argv.slice(3);
    const pages = await buildEpisodePages({ siteImages: await siteImages(), assets: await assetUrls(), only: only.length ? only : null });
    console.log(`${pages.length} episode pages rebuilt`);
  },

  async home() {
    const { assetUrls } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildHome } = await import('./build/home.js');
    const { buildGenrePages } = await import('./build/genres.js');
    const images = await siteImages();
    const assets = await assetUrls();
    const home = await buildHome({ siteImages: images, assets });
    const pages = await buildGenrePages({ siteImages: images, assets });
    console.log(`index.html and ${pages.length} genre pages rebuilt (${home.date})`);
  },

  async search() {
    const { assetUrls } = await import('./render/static.js');
    const { siteImages } = await import('./images/site.js');
    const { buildSearch } = await import('./build/search.js');
    const n = await buildSearch({ siteImages: await siteImages(), assets: await assetUrls() });
    console.log(`search page and index rebuilt (${n.shows} shows, ${n.episodes} episodes)`);
  },

  // npm run design [-- full [slug …] | voices]
  async design() {
    const { buildDesign, designList, pickVoices } = await import('./build/design.js');
    const { config } = await import('./config.js');
    const started = Date.now();
    const [what, ...slugs] = process.argv.slice(3);
    if (what === 'voices') console.log(`voices   → ${(await pickVoices()).join(', ')}`);
    const full = what !== 'full' ? [] : slugs.length ? slugs : (await designList()).shows;
    const { pages, episodes } = await buildDesign({ full });
    console.log(`design   → ${pages} pages and ${episodes} episode pages in ${((Date.now() - started) / 1000).toFixed(1)}s → ${config.paths.output}`);
  },

  async images() {
    const { siteImages } = await import('./images/site.js');
    const { showCard, genreCard } = await import('./images/cards.js');
    const { data } = await import('./data/index.js');
    const db = await data();
    await siteImages();
    let shows = 0; let genres = 0;
    for (const s of await db.shows()) if (await showCard(s)) shows++;
    for (const g of await db.genres()) if (await genreCard(g)) genres++;
    console.log(`Images up to date: site art, ${shows} show cards, ${genres} genre cards`);
  },

  async serve() {
    const { serve } = await import('./serve.js');
    serve();
  },

  async queue() { notYet('queue'); },
  async help() {
    console.log('Usage: crv-gen <build|home|search|design|today|shows [slug…]|people [slug…]|episodes [show…]|images|serve|config|new-show|queue>');
  },
};

function notYet(name) {
  console.error(`"${name}" is not implemented yet.`);
  process.exitCode = 1;
}

const run = commands[command] ?? commands.help;
run().catch((err) => {
  console.error(err.stack || err.message);
  process.exitCode = 1;
});
