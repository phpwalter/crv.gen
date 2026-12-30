// Loads and validates configuration from .env.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(repoRoot, '.env') });

const env = process.env;

function required(name) {
  const value = env[name];
  if (value === undefined || value === '') {
    throw new Error(`Missing required setting ${name} in .env (see .env.example)`);
  }
  return value;
}

function optional(name, fallback) {
  const value = env[name];
  return value === undefined || value === '' ? fallback : value;
}

function resolvePath(name) {
  return path.resolve(repoRoot, required(name));
}

function intList(name, fallback) {
  return optional(name, fallback).split(',').map((n) => parseInt(n.trim(), 10)).filter(Number.isFinite);
}

const appEnv = optional('APP_ENV', 'dev');
if (!['dev', 'production'].includes(appEnv)) {
  throw new Error(`APP_ENV must be "dev" or "production", got "${appEnv}"`);
}

export const config = Object.freeze({
  appEnv,
  isProduction: appEnv === 'production',
  siteUrl: required('SITE_URL').replace(/\/+$/, ''),
  // Set only for the design site (build/design.js): the site that has the pages it does not build.
  mainSiteUrl: optional('MAIN_SITE_URL', '').replace(/\/+$/, ''),
  siteName: optional('SITE_NAME', 'Classic Radio Vault'),
  dataSource: optional('DATA_SOURCE', 'sample'),
  social: Object.freeze([
    ['facebook', 'Facebook', 'SOCIAL_FACEBOOK'],
    ['x', 'X', 'SOCIAL_X'],
    ['instagram', 'Instagram', 'SOCIAL_INSTAGRAM'],
    ['youtube', 'YouTube', 'SOCIAL_YOUTUBE'],
  ].map(([key, name, setting]) => ({ key, name, url: optional(setting, '') }))),
  api: Object.freeze({
    url: optional('CRV_API_URL', 'http://localhost:8081/v1').replace(/\/+$/, ''),
    key: optional('CRV_API_KEY', ''),
  }),
  // The page player asks the API for an episode's stream with an audio-only key that is
  // public by design (it sits in the page) and only accepted from the site's origin.
  // Default: the API on the site's own origin (API_URL_BASE + /v1, which the web server — and
  // `serve` in dev — passes through to crv.api), so browsers make no cross-site requests.
  player: Object.freeze({
    apiUrl: optional('CRV_PUBLIC_API_URL', optional('API_URL_BASE', '/api').replace(/\/+$/, '') + '/v1').replace(/\/+$/, ''),
    key: optional('CRV_SITE_AUDIO_KEY', ''),
  }),
  paths: Object.freeze({
    fe: resolvePath('FE_PATH'),
    assetsMaster: resolvePath('ASSETS_MASTER_PATH'),
    output: resolvePath('OUTPUT_PATH'),
    audioRoot: resolvePath('AUDIO_ROOT'),
  }),
  urls: Object.freeze({
    audio: optional('AUDIO_URL_BASE', '/media/audio').replace(/\/+$/, ''),
    api: optional('API_URL_BASE', '/api').replace(/\/+$/, ''),
  }),
  home: Object.freeze({
    showCount: parseInt(optional('FEATURED_SHOW_COUNT', '6'), 10),
    genreCount: parseInt(optional('FEATURED_GENRE_COUNT', '4'), 10),
    timezone: optional('SITE_TIMEZONE', 'America/Chicago'),
  }),
  images: Object.freeze({
    card: intList('IMAGE_WIDTHS_CARD', '400,800'),
    hero: intList('IMAGE_WIDTHS_HERO', '800,1600'),
    portrait: intList('IMAGE_WIDTHS_PORTRAIT', '200,400'),
    quality: parseInt(optional('IMAGE_QUALITY', '80'), 10),
  }),
});
