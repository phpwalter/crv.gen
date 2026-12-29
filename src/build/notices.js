// /privacy/ and /cookies/: plain-text pages. They describe what the site really collects and stores; update them before that changes.
import { config } from '../config.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { genreTabs } from './genres.js';

const NOTICES = [
  ['privacy', 'Privacy Policy', `What ${config.siteName} collects, why, who else receives it, and how to have it corrected or deleted.`],
  ['cookies', 'Cookie Notice', `${config.siteName} sets no cookies. What that means, and which outside services your browser contacts.`],
];

export async function buildNotices({ siteImages, assets, now = new Date() }) {
  for (const [slug, title, description] of NOTICES) {
    await renderPage(`pages/${slug}.njk`, `/${slug}/`, {
      ...baseContext({ section: slug, images: siteImages, assets, now }),
      look: 'gold',
      genreTabs: await genreTabs(),
      page: { title: `${title} | ${config.siteName}`, description, canonical: absolute(`/${slug}/`), ogImage: absolute(siteImages.heroOg) },
    });
  }
}
