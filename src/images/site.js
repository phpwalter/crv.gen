// Site-wide art: header bar (split into fixed left piece + stretchy fill), logo,
// footer bar, home hero.
import path from 'node:path';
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
  };
}
