// Copies crv.fe/static (css, js, fonts, img) into <output>/assets and returns
// cache-busted URLs for the stylesheet.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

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
  const deco = await fs.readFile(path.join(config.paths.fe, 'static', 'css', 'deco.css'));
  const d = crypto.createHash('sha256').update(deco).digest('hex').slice(0, 10);
  const feature = await fs.readFile(path.join(config.paths.fe, 'static', 'css', 'feature.css'));
  const f = crypto.createHash('sha256').update(feature).digest('hex').slice(0, 10);
  return {
    css: `/assets/css/site.css?v=${v}`,
    deco: `/assets/css/deco.css?v=${d}`,
    feature: `/assets/css/feature.css?v=${f}`,
    img: '/assets/img',
    fonts: '/assets/fonts',
    js: '/assets/js',
  };
}
