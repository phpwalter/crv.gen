// Nunjucks environment reading templates from the crv.fe checkout.
import fs from 'node:fs/promises';
import path from 'node:path';
import nunjucks from 'nunjucks';
import { config } from '../config.js';

let env;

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
    env.addFilter('jsonLd', jsonLd);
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
