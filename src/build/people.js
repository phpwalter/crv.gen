// Person pages: /people/ (everyone, A–Z) and /people/<slug>/ (one person and their radio credits).
import { config } from '../config.js';
import { data } from '../data/index.js';
import { baseContext, absolute } from '../render/context.js';
import { renderPage } from '../render/env.js';
import { portraitLarge } from '../images/people.js';
import { genreTabs } from './genres.js';
import { showCardHead } from '../images/cards.js';
import { fitDescription, fitTitle } from '../lib/seo-text.js';
import { breadcrumbLd } from '../seo/jsonld.js';
import { episodePath } from '../lib/episode-url.js';
import { paragraphs, characterList, formatDate, isoDate } from '../lib/show-text.js';
import { sourceList } from '../lib/stock.js';
import { episodeGroups, hasSerials, isSerialPart } from '../lib/episode-groups.js';
import { lifeYears, lifeLine, creditsByShow, foldSerials, showCreditLine, creditTotals, isBarePerson, roleTotals, personDescription, outsideLinks, aliasLines, indexLetter, plainText, safeInlineHtml } from '../lib/person-text.js';

const CONCURRENCY = 8;

export async function buildPeopleIndex({ siteImages, assets, now = new Date() }) {
  const db = await data();
  const people = await db.people();
  const letters = new Map();
  for (const p of people) {
    const letter = indexLetter(p.sort_name);
    if (!letters.has(letter)) letters.set(letter, []);
    letters.get(letter).push({ slug: p.slug, name: p.name, sortName: p.sort_name, credits: p.credits, hasPortrait: Boolean(p.portrait) });
  }
  const groups = [...letters.entries()].sort(([a], [b]) => (a === '#') - (b === '#') || a.localeCompare(b))
    .map(([letter, list]) => ({ letter, people: list }));
  const intro = 'The actors, announcers, writers, directors and composers of old-time radio. '
    + 'Each page lists the shows and episodes they worked on and the characters they played.';
  const crumbs = [{ label: 'Home', href: '/' }, { label: 'People' }];

  const context = {
    ...baseContext({ section: 'people', images: siteImages, assets, now }),
    page: {
      title: fitTitle(`Old-Time Radio Actors, Writers & Crew A–Z | ${config.siteName}`, `Old-Time Radio People A–Z | ${config.siteName}`),
      description: fitDescription(intro),
      canonical: absolute('/people/'),
      ogImage: absolute(siteImages.heroOg),
    },
    breadcrumb: crumbs,
    genreTabs: await genreTabs(),
    look: 'gold',
    intro,
    summary: `${people.length.toLocaleString('en-US')} people`,
    groups,
    jsonld: [breadcrumbLd(crumbs)],
  };
  await renderPage('pages/person-list.njk', '/people/', context);
  return [{ path: '/people/', images: [] }];
}

export async function buildPersonPages({ siteImages, assets, now = new Date(), only = null }) {
  const db = await data();
  const people = await db.people();
  const tabs = await genreTabs();
  const todo = people.filter((p) => !only || only.includes(p.slug));
  // A few at a time: 930 people one after another would wait on the API most of the build.
  const pages = [];
  let next = 0;
  async function worker() {
    while (next < todo.length) {
      const summary = todo[next++];
      const person = await db.personDetail(summary.slug);
      if (person) pages.push(await buildPersonPage({ person, tabs, siteImages, assets, now }));
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return pages.sort((a, b) => a.path.localeCompare(b.path));
}

async function buildPersonPage({ person, tabs, siteImages, assets, now }) {
  const slug = person.slug;
  const urlPath = `/people/${slug}/`;
  const name = person.full_name;
  const db = await data();
  const groups = [];
  for (const g of creditsByShow(person)) {
    const showEps = g.episodes.length ? ((await db.showEpisodes(g.slug)) || []) : [];
    // Rows fold only the parts of a serial, never two single episodes that share a title.
    const parts = new Set(showEps.filter(isSerialPart).map((e) => e.id));
    const serials = hasSerials(showEps);
    // One list per credit type (Actor, Writer, …), so a single acting credit isn't lost among 50 writing ones.
    const lists = g.byRole.map((r) => {
      const list = { role: r.role, line: showCreditLine(r), detail: showCreditLine({ ...r, role: null }), episodes: r.episodes, rows: [], serialGroups: null };
      if (!r.episodes.length) return list;
      list.rows = foldSerials(r.episodes, { foldable: (e) => parts.has(e.id) })
        .map((row) => ({ ...row, href: episodePath(g.slug, row.ref), datetime: row.parts === 1 && row.date ? isoDate(row.sortDate, row.precision) : '' }));
      if (serials) {
        // A show with serials lists their episodes by serial, as on the show page (only the parts they're in).
        // The table's Character column goes, so the characters they played join the line above.
        const ids = new Set(r.episodes.map((e) => e.id));
        list.serialGroups = episodeGroups(showEps.filter((e) => ids.has(e.id)), {
          all: showEps, hrefOf: (e) => episodePath(g.slug, { number: e.episode_number, title: e.title, id: e.id }),
          dateOf: (e) => (e.released ? formatDate(e.released, e.released_precision || 'day') : null),
        });
        // Only when they are in a serial: someone heard only in single episodes keeps the episode table.
        if (!list.serialGroups.some((x) => x.kind === 'serial')) list.serialGroups = null;
        // Characters from the episodes join any the show credit names (already on the line).
        const played = [...new Set([...(r.characters || []), ...r.episodes.flatMap((e) => e.characters)])];
        if (list.serialGroups && played.length) {
          list.line = showCreditLine({ ...r, characters: played });
          list.detail = showCreditLine({ ...r, role: null, characters: played });
        }
      }
      return list;
    });
    groups.push({ ...g, line: showCreditLine(g), lists, card: await showCardHead(g.slug) });
  }
  const totals = creditTotals(groups);
  const portrait = await portraitLarge({ slug, folder: person.folder_name, portrait: person.portrait?.may_publish === false ? null : person.portrait?.file_name });
  const years = lifeYears(person.born, person.died);
  const bioText = plainText(person.bio);
  const bio = paragraphs(safeInlineHtml(person.bio));     // HTML-safe; only <em>/<strong> survive
  const works = person.source_works || [];
  const thin = isBarePerson(person, totals);
  const description = fitDescription(bioText.length > 80 ? bioText : personDescription(name, groups, totals));

  // The summary: one row per credit type (Actor · 1 show · 1 episode · 1951).
  const span = (a, b) => (a ? (a === b ? String(a) : `${a}–${b}`) : '');
  const facts = roleTotals(groups).map((t) => ({
    role: t.role,
    shows: `${t.shows} ${t.shows === 1 ? 'show' : 'shows'}`,
    episodes: t.episodes ? `${t.episodes.toLocaleString('en-US')} ${t.episodes === 1 ? 'episode' : 'episodes'}` : 'series credit',
    years: span(t.first, t.last),
  }));

  const crumbs = [{ label: 'Home', href: '/' }, { label: 'People', href: '/people/' }, { label: name }];
  const context = {
    ...baseContext({ section: 'people', images: siteImages, assets, now }),
    page: {
      title: fitTitle(
        ...(years && !years.includes(' ') ? [`${name} (${years}) — Old-Time Radio Credits | ${config.siteName}`] : []),
        `${name} — Old-Time Radio Credits | ${config.siteName}`,
        `${name} | ${config.siteName}`,
        name,
      ),
      description,
      canonical: absolute(urlPath),
      ogImage: absolute(portrait && !portrait.placeholder ? portrait.src : siteImages.heroOg),   // never the placeholder
      ogType: 'profile',
      noindex: thin,
    },
    breadcrumb: crumbs,
    genreTabs: tabs,
    look: 'gold',
    person: {
      name,
      portrait,
      portraitYear: person.portrait?.taken_year ? `${person.portrait.taken_year_circa ? 'c. ' : ''}${person.portrait.taken_year}` : '',
      life: lifeLine(person),
      ...(({ bornAs, creditedAs }) => ({ bornAs, aliases: creditedAs }))(aliasLines(person.aliases)),
      bio,
      facts,
      links: outsideLinks(person.links),
      works,
      sources: sourceList(person.sources),
    },
    groups,
    jsonld: [breadcrumbLd(crumbs), personLd({ person, urlPath, portrait: portrait?.placeholder ? null : portrait, totals, description })],
  };
  await renderPage('pages/person.njk', urlPath, context);
  return { path: urlPath, noindex: thin, images: portrait && !portrait.placeholder ? [absolute(portrait.src)] : [] };
}

function personLd({ person, urlPath, portrait, totals, description }) {
  const date = (d, prec) => (d ? (prec === 'year' ? String(d).slice(0, 4) : String(d).slice(0, 10)) : null);
  const sameAs = outsideLinks(person.links).filter((l) => l.label !== 'Sound clip').map((l) => l.url);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.full_name,
    url: absolute(urlPath),
    description,
    ...(portrait ? { image: absolute(portrait.src) } : {}),
    ...(person.born ? { birthDate: date(person.born, person.born_precision) } : {}),
    ...(person.died ? { deathDate: date(person.died, person.died_precision) } : {}),
    ...(person.aliases?.length ? { alternateName: person.aliases.map((a) => a.name) } : {}),
    ...(totals.roles.length ? { jobTitle: totals.roles.join(', ') } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}
