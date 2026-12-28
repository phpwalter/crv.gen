// /curate/: the "Help curate a show" form. Show pages link to it with ?show=<slug>; static/js/curate.js sends it to the API.
import { config } from '../config.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { genreTabs } from './genres.js';

export async function buildCurate({ siteImages, assets, now = new Date() }) {
  const shows = await (await data()).shows();
  return renderPage('pages/curate.njk', '/curate/', {
    ...baseContext({ section: 'curate', images: siteImages, assets, now }),
    genreTabs: await genreTabs(),
    apiUrl: `${config.urls.api}/v1`,
    shows: shows.map((s) => ({ slug: s.slug, title: s.title })).sort((a, b) => a.title.localeCompare(b.title)),
    page: {
      title: `Help Curate a Show | ${config.siteName}`,
      description: 'Know an old-time radio show well? Offer to help with its dates, cast, pictures or recordings.',
      canonical: absolute('/curate/'),
      ogImage: absolute(siteImages.heroOg),
      bodyClass: 'page-curate',
    },
  });
}
