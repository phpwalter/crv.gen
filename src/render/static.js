// Copies crv.fe/static (css, js, fonts, img) into <output>/assets and returns
// cache-busted URLs for the stylesheet.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { PAINTED_LOOKS } from '../lib/show-look.js';

export async function copyStatic() {
  const from = path.join(config.paths.fe, 'static');
  const to = path.join(config.paths.output, 'assets');
  await fs.mkdir(to, { recursive: true });
  await fs.cp(from, to, {
    recursive: true,
    filter: (src) => !src.endsWith('.gitkeep'),
  });
  return assetUrls();
}

export async function assetUrls() {
  const css = await fs.readFile(path.join(config.paths.fe, 'static', 'css', 'site.css'));
  const v = crypto.createHash('sha256').update(css).digest('hex').slice(0, 10);
  // Pages on the fixed structure (layouts/page.njk): base.css, then the sheets of the page's look.
  const sheet = async (file) => {
    const text = await fs.readFile(path.join(config.paths.fe, 'static', 'css', file));
    return `/assets/css/${file}?v=${crypto.createHash('sha256').update(text).digest('hex').slice(0, 10)}`;
  };
  const house = await sheet('house.css');
  const painted = await sheet('painted.css');   // shared by the painted looks
  const looks = {};
  for (const file of await fs.readdir(path.join(config.paths.fe, 'static', 'css', 'looks'))) {
    const look = path.basename(file, '.css');
    looks[look] = [house, ...(PAINTED_LOOKS.includes(look) ? [painted] : []), await sheet(`looks/${file}`)];
  }
  return {
    fontFaces: await sheet('fonts.css'),
    base: await sheet('base.css'),
    looks,
    css: `/assets/css/site.css?v=${v}`,
    img: '/assets/img',
    fonts: '/assets/fonts',
    js: '/assets/js',
  };
}
