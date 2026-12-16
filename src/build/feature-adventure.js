// Featured show pages, "adventure" layout (Adventures by Morse): a painted hero, a Featured
// panel that shows a different serial each day, and tiles to the show's own Stories,
// Cast and Writers pages:
//
//   /shows/<slug>/stories/          the serials, each with its first part's teaser
//   /shows/<slug>/stories/<serial>/  one serial: every part, in order, with synopses
//   /shows/<slug>/cast/             performers with portraits, episode counts, characters
//   /shows/<slug>/writers/          writers (and other crew) the same way
//
// Pictures come from feature.json, usually crop boxes on one painted mockup.
import { config } from '../config.js';
import { featureImage, streamWorks } from './feature.js';
import { portraitThumb } from '../images/people.js';
import { episodePath } from '../lib/episode-url.js';
import { serialTitles } from '../lib/episode-title.js';
import { localDate } from '../lib/daily-pick.js';
import { slugify } from '../lib/slug.js';
import { castGroups, creditLine, characterList } from '../lib/show-text.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd, collectionLd } from '../seo/jsonld.js';

const SECTIONS = ['stories', 'cast', 'writers'];
const realTitle = (t) => (t && String(t).toLowerCase() !== 'unknown' ? String(t) : null);
// Titles and initials that end in a period without ending the sentence ("Dr. Hans Gunther").
const ABBREV = /(?:^|\s)(?:Dr|Mr|Mrs|Ms|Prof|Capt|Col|Gen|Lt|Sgt|St|Jr|Sr|Mt|No|vs|etc|[A-Z])\.$/;
export function firstSentence(text) {
  const t = String(text || '').trim();
  const re = /[.!?](?=\s|$)/g;
  let m;
  while ((m = re.exec(t))) {
    const upto = t.slice(0, m.index + 1);
    if (!ABBREV.test(upto)) return upto;
  }
  return t;
}
const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** The show's serials in broadcast order, each with its parts (episodes sorted by part). */
export function serialsOf(card, episodes) {
  const sorted = [...episodes].sort((a, b) => (a.episode_number ?? Infinity) - (b.episode_number ?? Infinity));
  const serials = [];
  const bySlug = new Map();
  for (const e of sorted) {
    if (!e.arc_title) continue;
    const slug = slugify(e.arc_title);
    if (!bySlug.has(slug)) {
      const s = { slug, title: e.arc_title, href: `/shows/${card.slug}/stories/${slug}/`, parts: [] };
      bySlug.set(slug, s);
      serials.push(s);
    }
    bySlug.get(slug).parts.push(e);
  }
  for (const s of serials) {
    s.parts.sort((a, b) => (a.arc_part ?? 0) - (b.arc_part ?? 0));
    s.first = s.parts[0];
    s.teaser = firstSentence(s.first?.synopsis);
    s.count = plural(s.parts.length, 'part', 'parts');
  }
  return serials;
}

/** The episode list has no synopses: take them from the full records (fetched once per show). */
const synopsisCache = new Map();
async function withSynopses(db, slug, episodes) {
  if (!synopsisCache.has(slug)) {
    const map = new Map();
    for (const d of await db.showEpisodeDetails(slug)) map.set(d.episode_id ?? d.id, d.synopsis || '');
    synopsisCache.set(slug, map);
  }
  const map = synopsisCache.get(slug);
  return episodes.map((e) => ({ ...e, synopsis: e.synopsis || map.get(e.id) || '' }));
}

/** Day number in the site's time zone, for the daily rotation. */
function dayNumber(now) {
  return Math.floor(Date.parse(`${localDate(config.home.timezone, now)}T00:00:00Z`) / 86400000);
}

async function people(db, card) {
  const { performers, crew } = castGroups(await db.showPeople(card.slug));
  const withThumbs = async (list) => {
    const out = [];
    for (const p of list) out.push({ ...p, thumb: await portraitThumb(p), line: creditLine(p), as: characterList(p.characters) });
    return out;
  };
  return {
    performers: await withThumbs(performers),
    crew: await Promise.all(crew.map(async (g) => ({ role: g.role, people: await withThumbs(g.people) }))),
  };
}

/** Context for the adventure-layout show page. */
export async function adventureContext({ feature, card, episodes: list, db, now }) {
  const slug = card.slug;
  const episodes = await withSynopses(db, slug, list);
  const serials = serialsOf(card, episodes);
  const { performers, crew } = await people(db, card);
  const writers = crew.reduce((n, g) => n + g.people.length, 0);
  const sec = feature.sections || {};

  let featured = null;
  if (serials.length) {
    const s = serials[dayNumber(now) % serials.length];
    const part1 = s.first;
    const playable = feature.featured?.player !== false && part1 && (await streamWorks(part1.id));
    featured = {
      label: feature.featured?.label || 'Featured Episode',
      title: s.title,
      href: s.href,
      teaser: s.teaser,
      count: s.count,
      part1: part1 && {
        title: realTitle(part1.title) || `Part ${part1.arc_part}`,
        href: episodePath(slug, { number: part1.episode_number, title: part1.title, id: part1.id }),
      },
      image: await featureImage(feature, slug, feature.featured?.image, 'featured', [317, 634], '(max-width: 1100px) 20vw, 300px'),
      player: playable ? { episodeId: part1.id, apiUrl: config.player.apiUrl, key: config.player.key } : null,
    };
  }

  const counts = { stories: plural(serials.length, 'serial', 'serials'), cast: plural(performers.length, 'performer', 'performers'), writers: plural(writers, 'writer', 'writers') };
  const tiles = [];
  for (const key of SECTIONS) {
    if (!sec[key]) continue;
    tiles.push({
      key,
      label: sec[key].title,
      count: counts[key],
      href: `/shows/${slug}/${key}/`,
      image: await featureImage(feature, slug, sec[key].image, `tile-${key}`, [284, 568], '(max-width: 1100px) 18vw, 270px'),
    });
  }

  return {
    layout: 'adventure',
    theme: feature.theme || 'jungle',
    hero: await featureImage(feature, slug, feature.hero, 'hero', [560, 1120], '(max-width: 1100px) 46vw, 560px'),
    featured,
    tiles,
  };
}

/** Stories, one page per serial, Cast and Writers. */
export async function buildAdventurePages({ feature, card, show, episodes: list, db, siteImages, assets, now }) {
  const slug = card.slug;
  const episodes = await withSynopses(db, slug, list);
  const sec = feature.sections || {};
  const serials = serialsOf(card, episodes);
  const serial = serialTitles(episodes);
  const { performers, crew } = await people(db, card);
  const showCrumb = { label: show.title, href: `/shows/${slug}/` };
  const pages = [];
  const tileImage = (key) => featureImage(feature, slug, sec[key]?.image, `tile-${key}`, [284, 568], '(max-width: 1100px) 22vw, 300px');

  const page = async ({ urlPath, crumbs, title, description, heading, intro, key, body, ld }) => {
    const image = await tileImage(key);
    const context = {
      ...baseContext({ section: 'shows', images: siteImages, assets, now }),
      page: {
        title, description: fitDescription(description), canonical: absolute(urlPath),
        ogImage: absolute(image ? image.src : siteImages.heroOg),
        bodyClass: `page-show-section theme-noir theme-${feature.theme || 'jungle'}`,
      },
      breadcrumb: crumbs,
      show: { slug, title: show.title },
      section: { key, heading, intro, image, ...body },
      sections: SECTIONS.filter((k) => sec[k]).map((k) => ({ key: k, label: sec[k].title, href: `/shows/${slug}/${k}/`, current: k === key })),
      jsonld: [breadcrumbLd(crumbs), ...(ld ? [ld] : [])],
    };
    await renderPage('pages/show-adventure-section.njk', urlPath, context);
    pages.push({ path: urlPath, images: image ? [absolute(image.src)] : [] });
  };

  // ---- Stories, and a page per serial ----
  if (sec.stories) {
    const urlPath = `/shows/${slug}/stories/`;
    await page({
      urlPath, key: 'stories',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.stories.title }],
      title: fitTitle(`${show.title} Stories — All ${serials.length} Serials | ${config.siteName}`, `${show.title} Stories | ${config.siteName}`, `${show.title} Stories`),
      description: `${show.title}: ${plural(serials.length, 'serial', 'serials')}, ${plural(episodes.length, 'episode', 'episodes')}. ${sec.stories.intro || ''}`,
      heading: `${show.title}: ${sec.stories.title}`, intro: sec.stories.intro || '',
      body: { kind: 'stories', serials: serials.map((s) => ({ title: s.title, href: s.href, count: s.count, teaser: s.teaser })) },
      ld: collectionLd({ name: `${show.title}: ${sec.stories.title}`, description: sec.stories.intro || '', url: absolute(urlPath), items: serials.map((s) => ({ url: s.href, name: s.title })) }),
    });
    for (const [i, s] of serials.entries()) {
      const parts = s.parts.map((e) => ({
        part: e.arc_part,
        chapter: realTitle(e.title) && realTitle(e.title).toLowerCase().replace(/^the /, '') !== s.title.toLowerCase().replace(/^the /, '') ? e.title : null,
        title: serial(e) || realTitle(e.title) || `Part ${e.arc_part}`,
        href: episodePath(slug, { number: e.episode_number, title: e.title, id: e.id }),
        number: e.episode_number,
        synopsis: e.synopsis || '',
      }));
      await page({
        urlPath: s.href, key: 'stories',
        crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.stories.title, href: `/shows/${slug}/stories/` }, { label: s.title }],
        title: fitTitle(`${s.title} — ${show.title} Serial in ${s.parts.length} Parts | ${config.siteName}`, `${s.title} — ${show.title} | ${config.siteName}`, `${s.title} — ${show.title}`),
        description: `${s.title}, ${article(show.title)} ${show.title} serial in ${s.parts.length} parts. ${s.teaser}`,
        heading: s.title, intro: `${cap(article(show.title))} ${show.title} serial in ${s.parts.length} parts.`,
        body: {
          kind: 'serial', parts,
          prev: serials[i - 1] ? { title: serials[i - 1].title, href: serials[i - 1].href } : null,
          next: serials[i + 1] ? { title: serials[i + 1].title, href: serials[i + 1].href } : null,
        },
        ld: collectionLd({ name: `${s.title} (${show.title})`, description: s.teaser, url: absolute(s.href), items: parts.map((p) => ({ url: p.href, name: p.title })) }),
      });
    }
  }

  // ---- Cast ----
  if (sec.cast) {
    await page({
      urlPath: `/shows/${slug}/cast/`, key: 'cast',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.cast.title }],
      title: fitTitle(`${show.title} Cast — Actors and Characters | ${config.siteName}`, `${show.title} Cast | ${config.siteName}`, `${show.title} Cast`),
      description: `The cast of ${show.title}: ${performers.slice(0, 6).map((p) => p.name).join(', ')}. ${sec.cast.intro || ''}`,
      heading: `${show.title}: ${sec.cast.title}`, intro: sec.cast.intro || '',
      body: { kind: 'people', groups: performers.length ? [{ role: null, people: performers }] : [] },
    });
  }

  // ---- Writers (and any other crew) ----
  if (sec.writers) {
    const names = crew.flatMap((g) => g.people.map((p) => p.name));
    await page({
      urlPath: `/shows/${slug}/writers/`, key: 'writers',
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Shows', href: '/shows/' }, showCrumb, { label: sec.writers.title }],
      title: fitTitle(`${show.title} Writers and Crew | ${config.siteName}`, `${show.title} Writers | ${config.siteName}`, `${show.title} Writers`),
      description: `Who wrote ${show.title}: ${names.join(', ') || 'writers and crew'}. ${sec.writers.intro || ''}`,
      heading: `${show.title}: ${sec.writers.title}`, intro: sec.writers.intro || '',
      body: { kind: 'people', groups: crew },
    });
  }
  return pages;
}
