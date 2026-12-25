# Classic Radio Vault — Architecture

The site is split across five repositories:

| Repo | Purpose | Stack |
|------|---------|-------|
| **crv.db**  | PostgreSQL schema, stored procedures/functions, migrations, seed data | PostgreSQL (UTF-8), SQL |
| **crv.api** | JSON API used by live listings, search, the audio player, and the admin app | PHP 8.3, Slim 4, PDO (pgsql) |
| **crv.gen** | Static site generator: reads `crv`, renders HTML, optimizes images, writes sitemaps | Node.js 20+, Nunjucks, sharp |
| **crv.fe**  | Front end: page templates, CSS, JS, site art, and the curator/admin app | HTML/CSS + vanilla JS; admin in Vue 3 + Vite |
| **crv.assets** | Original artwork (PNG): genre cards, show cards, site art, portraits | — |

Before launch (and before any big release), work through the [production checklist](PRODUCTION-CHECKLIST.md): 20 checks, each with its status in this project.

## Local layout (dev)

```
L:\var\www\crv\
├── crv.api\          git: phpwalter/crv.api
├── crv.assets\       git: phpwalter/crv.assets   (original artwork, PNG)
│   ├── site\                                  logo, hero, textures
│   ├── genre\<genre-slug>\                    <genre-slug>-card.png
│   ├── shows\<genre-slug>\<show-slug>\        <show-slug>-card.png, <show-slug>-hero.png …
│   └── people\<last-first>\                   portraits
├── crv.db\           git: phpwalter/crv.db
├── crv.fe\           git: phpwalter/crv.fe
├── crv.gen\          git: phpwalter/crv.gen
└── site\             generated web root (disposable, not in git)
```

`ASSETS_MASTER_PATH` and `OUTPUT_PATH` default to `../crv.assets` and `../site`, relative to `crv.gen`.

Show master folders are grouped by genre. The generator looks for a show's folder under its database genre first, then under every genre folder, so a genre change never loses the images. The public URL stays `/shows/<show-slug>/` either way.

Originals are PNG. Names are `<slug>-card.png`, `<slug>-hero.png`; a second variant of the same image adds `-2`, `-3` ….

## Ground rules

1. **Only crv.api touches the database,** and only through stored functions (`api.*`). Everything else, the generator included, uses the API with a key, the same way outside developers do. Admin logons are the only exception.
2. **Never hard-delete.** Every table has `is_active`, `created_at`, `created_by`, `modified_at`, `modified_by`. Deleting a record means setting `is_active = false`.
3. **The site folder is disposable.** Everything under the generated web root can be erased and rebuilt from the database plus the master images.
4. **SEO first.** Every public page exists as real HTML. JavaScript only enhances it (sorting, filtering, paging, playback). It never supplies content that crawlers need.

## Data flow

```
                        crv (PostgreSQL)
                               │  api.* functions only, as crv_api
                               ▼
                           crv.api  ◄──── outside developers (their own keys)
                               │  /v1, X-API-Key
 crv.assets/ (originals)       │  (generator key: read + build)
        │                      ▼
   ┌─────────────────────── crv.gen ───────────────────────┐
   │  images → WebP sizes     data → Nunjucks templates     │
   │  sitemaps, robots.txt    JSON-LD (schema.org)          │
   └───────────────────────────┬───────────────────────────┘
                               ▼
                       site/  (web root)  ◄──── crv.fe templates, css, js
                               │
              browser ─────────┤
                               └── /api/*  → crv.api (site key)
                                   /admin  → crv.fe/admin (Vue) → crv.api
                                   /media/audio/* → AUDIO_ROOT (configurable)
```

## Generated web root

```
site/
├── index.html                       landing page (rebuilt daily)
├── robots.txt
├── sitemap.xml                      index → sitemaps/*.xml
├── sitemaps/                        shows.xml, episodes-N.xml, people.xml, images.xml
├── assets/                          css/, js/, fonts/, img/ (site-wide art)
├── shows/
│   ├── index.html
│   └── <show-slug>/
│       ├── index.html
│       ├── <show-slug>-card-400.webp, -800.webp
│       ├── <show-slug>-hero-1600.webp
│       └── episodes/
│           ├── index.html
│           └── <nnn>-<episode-slug>/index.html
├── genre/
│   ├── index.html
│   └── <genre-slug>/
│       ├── index.html
│       └── <genre-slug>-card-400.webp, -800.webp
├── people/<first-last>/             index.html, <first-last>-400.webp …
├── characters/<show-slug>/<character-slug>/index.html
├── on-this-day/<mm-dd>/index.html
└── search/index.html
```

Audio is **not** inside `site/`. The database stores each recording's path relative to `AUDIO_ROOT` (for example `Mystery/Boston Blackie/BB 1945-04-11 042.mp3`). The public URL is `AUDIO_URL_BASE` + that relative path. The web server maps `AUDIO_URL_BASE` to `AUDIO_ROOT`, so switching between dev (`D:/OTR/Shows`) and production storage is purely a config change.

## URL rules

- A show's URL never includes its genre, so changing a show's genre doesn't break any links.
- Episode slug: three-digit episode number + title slug (`042-the-stolen-pearls`). Untitled episodes stay unique because of the number.
- People URLs use first-last (`/people/chester-morris/`). The master image folders keep the last-first convention (`crv.assets/people/morris-chester/`).
- Lowercase, hyphen-separated, ASCII. Accented characters are transliterated.

## Images

- Masters live in `crv.assets` and are never served.
- The generator outputs WebP at fixed widths, with descriptive filenames.
- It strips EXIF bloat but keeps the IPTC creator/credit fields and the digital-source-type field (marks AI-generated art).
- Every `<img>` gets `alt`, `width`, `height`, `loading="lazy"` (except the image at the top of the page, which loads first) and `srcset`.
- Card art carries its own title lettering (see **Title art** below).

## Title art

Every show card and genre card has its title lettered into the artwork, and that lettering stays an image. Search engines get the same words as text, from the database, through these routes:

1. **`alt` text = the lettering on the art, word for word.** Show cards carry the title and year range, so `alt="The Shadow, 1930–1954"`. Genre cards carry the genre name, so `alt="Mystery"` (the arrow isn't mentioned). The card is a link, so Google uses its alt text as the link's anchor text: `<a href="/shows/the-shadow/"><img alt="The Shadow, 1930–1954" …></a>`. No extra keywords.
2. **No captions under cards.** Everything a card says is already in its alt text. The show page links to its genre through the breadcrumb and the page body, so cards don't need to.
3. **The page heading is the title art itself:** `<h1><img src="…the-shadow-card-800.webp" alt="The Shadow, 1930–1954" …></h1>`. An image inside an `<h1>` with alt text is a valid, accessible heading. Google reads it as heading text, and screen readers announce it as a heading. This page has no other `<h1>`.
4. **Text everywhere else on the page:** `<title>` ("The Shadow (1930–1954) — Old-Time Radio Episodes, Cast & Logs | Classic Radio Vault"), meta description, breadcrumb (`Home › Shows › The Shadow`), the opening paragraph of the show description, and the plain-text episode/cast lists.
5. **Structured data:** `RadioSeries.name`, `.image` and `.genre` in JSON-LD. Google reads these even when the visible title is an image.
6. **Image search:** the descriptive filename (`the-shadow-card-800.webp`), the image sitemap entry (`<image:loc>` per show), and IPTC title/credit kept in the published file.

What we don't do: hidden text, CSS image replacement (`text-indent:-9999px`), or text that differs from what the image shows. Google can treat any of those as cloaking.

The generator builds show alt text from the database `title` and first/last air years (`The Shadow, 1930–1954`), and genre alt text from the genre `name`. If the lettering on the art ever differs from that (an abbreviation, a different year span), an optional `card_alt` overrides it so the alt text always matches what the image shows.

## Page width and phones (later)

Pages have a minimum width of 880px (`--page-min` in site.css). Between 880 and 1100px the header and footer scale down (smaller logo, menu text and search box); below 880 the page stays 880px wide and the window scrolls sideways. No layout rules apply below 880 until the phone layout is designed.

Phone art is already collected: `<show-slug>-card-mobile.png` (wide 2.84:1 cards). Genre pages use them at every size. For the regular 5:4 cards, `MOBILE_MAX` in `crv.gen/src/images/cards.js` sets the width below which they swap to the wide art; it is `null` (never) while the 880px minimum is in place. Templates use `<picture>`, so phone art slots in as an extra `<source>` with no template rewrite.

## Rebuild triggers

| Trigger | Rebuilds |
|--------|----------|
| Daily (scheduled, ~00:05 local) | `index.html`: 6 random shows and 4 random genres, seeded by date |
| Curator saves a show / episode / person | That page plus the pages linking to it (show, its episode list, the people involved) and the affected sitemap |
| Full build (`npm run build`) | Everything |

The database records changes in a rebuild queue. `crv.gen` processes that queue.

## Live (API-driven) listings

Episode and cast listings are generated into the HTML as complete lists of plain links. On load, a small script calls `crv.api` to add sorting, filtering and paging on top. Crawlers see every link even when JavaScript doesn't run.

## Structured data (JSON-LD)

| Page | schema.org type |
|------|-----------------|
| Show | `RadioSeries` |
| Episode | `RadioEpisode` (`partOfSeries`, `episodeNumber`, `actor`, `director`, `author`, `datePublished`, `associatedMedia` → `AudioObject`) |
| Person | `Person` |
| Character | `Thing` / `Role` via `actor` → `characterName` |
| Every page | `BreadcrumbList` |
| Home | `WebSite` with `SearchAction` |

## Environments

Every repo has a committed `.env.example` and an uncommitted `.env` per environment (`APP_ENV=dev|production`). Audio location, API address and key, site URL and output paths are all set in `.env`.
