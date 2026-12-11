// robots.txt and sitemap.xml. The sitemap grows as page types are added.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

export async function writeRobots() {
  const lines = config.isProduction
    ? ['User-agent: *', 'Disallow: /admin/', 'Disallow: /api/', '', `Sitemap: ${config.siteUrl}/sitemap.xml`]
    : ['# Not production: keep crawlers out', 'User-agent: *', 'Disallow: /'];
  await fs.writeFile(path.join(config.paths.output, 'robots.txt'), lines.join('\n') + '\n');
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** urls: [{ path, lastmod?, images?: [absoluteUrl] }] */
export async function writeSitemap(urls) {
  const body = urls.map((u) => [
    '  <url>',
    `    <loc>${esc(config.siteUrl + u.path)}</loc>`,
    u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>` : null,
    ...(u.images ?? []).map((img) => `    <image:image><image:loc>${esc(img)}</image:loc></image:image>`),
    '  </url>',
  ].filter(Boolean).join('\n')).join('\n');
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
    + body + '\n</urlset>\n';
  await fs.writeFile(path.join(config.paths.output, 'sitemap.xml'), xml);
}
