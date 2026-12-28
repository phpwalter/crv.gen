// Nunjucks environment reading templates from the crv.fe checkout.
import fs from 'node:fs/promises';
import path from 'node:path';
import nunjucks from 'nunjucks';
import { config } from '../config.js';

let env;

/** Lettering size for a cover made from a show's name, as a share of the cover's width: shorter names are larger. */
export function coverSize(title, scale = 1) {
  const n = String(title).length;
  const size = n < 9 ? 20 : n < 15 ? 16 : n < 24 ? 13 : n < 34 ? 11 : 9;
  return Math.round(size * scale * 10) / 10;
}

/** JSON for a <script> block: "<" is escaped so stored text such as "</script>" cannot end the block. */
export function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function templates() {
  if (!env) {
    env = new nunjucks.Environment(
      new nunjucks.FileSystemLoader(path.join(config.paths.fe, 'templates')),
      { autoescape: true, throwOnUndefined: false, trimBlocks: true, lstripBlocks: true },
    );
    env.addFilter('coverSize', coverSize);
    env.addFilter('jsonLd', jsonLd);
    env.addFilter('number', (n) => Number(n).toLocaleString('en-US'));
  }
  return env;
}

/** Render a template and write it to <output>/<urlPath>/index.html. */
export async function renderPage(template, urlPath, context) {
  const html = templates().render(template, context);
  const dir = path.join(config.paths.output, ...urlPath.split('/').filter(Boolean));
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'index.html');
  await fs.writeFile(file, html, 'utf8');
  return file;
}
