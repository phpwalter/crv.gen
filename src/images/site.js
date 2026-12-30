// Site-wide art: header bar (split into fixed left piece + stretchy fill), logo,
// footer bar, home hero.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { responsive, single, socialJpeg, size } from './pipeline.js';

// Width (in source pixels) of the header bar's fixed left piece: the logo tab
// and its curve. Everything to the right of it is stretched.
export const HEADER_LEFT_PX = 470;

const master = (name) => path.join(config.paths.assetsMaster, 'site', name);
const OUT = path.join('assets', 'img', 'site');

export async function siteImages() {
  const bar = master('header-bar.png');
  const { width: bw, height: bh } = await size(bar);

  const hero = master('home-hero.png');
  return {
    headerLeft: await single(bar, path.join(OUT, 'header-left.webp'), { left: 0, top: 0, width: HEADER_LEFT_PX, height: bh }),
    headerFill: await single(bar, path.join(OUT, 'header-fill.webp'), { left: HEADER_LEFT_PX, top: 0, width: bw - HEADER_LEFT_PX, height: bh }),
    footerBar: await single(master('footer-bar.png'), path.join(OUT, 'footer-bar.webp')),
    logo: await responsive(master('logo.png'), OUT, 'logo', [400, 800], '352px'),
    hero: await responsive(hero, OUT, 'home-hero', [1024, 1600, 2048], `min(100vw - 40px, ${1680}px)`),
    heroOg: await socialJpeg(hero, path.join(OUT, 'home-hero-og.jpg')),
    curator: await responsive(master('curator.png'), OUT, 'curator', [240, 480, 800], '240px'),
    medallion: await medallionPng(),
    icons: await favicons(),
  };
}

// Square logo for structured data (Google wants a square-ish logo, ≥112px).
async function medallionPng() {
  const rel = path.join(OUT, 'medallion-512.png');
  const dest = path.join(config.paths.output, rel);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await sharp(master('medallion.png')).resize({ width: 512, height: 512, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(dest);
  return '/' + rel.split(path.sep).join('/');
}

// Browser and phone icons: crv.assets/favicon_io/* copied to the web root as
// they are (browsers ask for /favicon.ico), plus a site.webmanifest with the
// site's name and colours.
async function favicons() {
  const from = path.join(config.paths.assetsMaster, 'favicon_io');
  const files = (await fs.readdir(from)).filter((f) => /\.(png|ico)$/i.test(f));
  for (const f of files) await fs.copyFile(path.join(from, f), path.join(config.paths.output, f));
  const manifest = {
    name: config.siteName,
    short_name: 'CRV',
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    theme_color: '#3a0508',
    background_color: '#f2dfb8',
    display: 'standalone',
    start_url: '/',
  };
  await fs.writeFile(path.join(config.paths.output, 'site.webmanifest'), JSON.stringify(manifest, null, 2));
  return files;
}
