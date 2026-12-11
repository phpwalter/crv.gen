// Values every page template receives: site, navigation, footer, images, assets.
import { config } from '../config.js';

export const NAV = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'shows', label: 'Shows', href: '/shows/' },
  { key: 'browse', label: 'Browse', href: '/browse/' },
  { key: 'genres', label: 'Genres', href: '/genre/' },
  { key: 'about', label: 'About', href: '/about/' },
];

export const FOOTER_NAV = [
  { label: 'About', href: '/about/' },
  { label: 'Help', href: '/help/' },
  { label: 'Contact', href: '/contact/' },
  { label: 'Privacy', href: '/privacy/' },
  { label: 'Terms', href: '/terms/' },
];

// Social links: configured URLs only in production; in dev every icon shows (as "#") so the footer can be reviewed.
function social() {
  return config.social
    .map((s) => ({ ...s, url: s.url || (config.isProduction ? '' : '#') }))
    .filter((s) => s.url);
}

export function baseContext({ section, images, assets, now = new Date() }) {
  return {
    site: { name: config.siteName, url: config.siteUrl, year: now.getFullYear() },
    nav: NAV.map((item) => ({ ...item, current: item.key === section })),
    footerNav: FOOTER_NAV,
    social: social(),
    images,
    assets,
  };
}

export const absolute = (urlPath) => config.siteUrl + urlPath;
