// The plain-text pages the footer links to. The privacy and cookie pages describe what the site really collects and stores;
// update them before that changes. Help quotes the labels and player messages, so it changes with them.
import { config } from '../config.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { genreTabs } from './genres.js';

const NOTICES = [
  ['about', 'About', `What ${config.siteName} is, what you will find here and where its facts come from.`],
  ['help', 'Help', `How to find a show, play an episode and report a mistake on ${config.siteName}, and what the labels mean.`],
  ['contact', 'Contact', `How to reach ${config.siteName} about a mistake, a problem, your personal information or copyright.`],
  ['terms', 'Terms of Service', `The terms for using ${config.siteName}, for curators and for API keys.`],
  ['privacy', 'Privacy Policy', `What ${config.siteName} collects, why, who else receives it, and how to have it corrected or deleted.`],
  ['cookies', 'Cookie Notice', `${config.siteName} sets no cookies and saves nothing in your browser.`],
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
