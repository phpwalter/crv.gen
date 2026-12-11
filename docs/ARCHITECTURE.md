# Classic Radio Vault — Architecture

The site is split across four repositories:

| Repo | Purpose | Stack |
|------|---------|-------|
| **crv.db**  | PostgreSQL schema, stored procedures/functions, migrations, seed data | PostgreSQL (UTF-8), SQL |
| **crv.api** | JSON API used by live listings, search, the audio player, and the admin app | PHP 8.3, Slim 4, PDO (pgsql) |
| **crv.gen** | Static site generator: reads `crv`, renders HTML, optimizes images, writes sitemaps | Node.js 20+, Nunjucks, sharp |
| **crv.fe**  | Front end: page templates, CSS, JS, site art, and the curator/admin app | HTML/CSS + vanilla JS; admin in Vue 3 + Vite |

## Local layout (dev)

```
L:\var\www\crv\
├── crv.api\          git: phpwalter/crv.api
├── crv.db\           git: phpwalter/crv.db
├── crv.fe\           git: phpwalter/crv.fe
├── crv.gen\          git: phpwalter/crv.gen
├── assets-master\    original images (not in git — back this up)
│   ├── site\              logo, hero, textures
│   ├── genre\<genre-slug>\  <genre-slug>-card.png
│   ├── shows\<genre-slug>\<show-slug>\   <show-slug>-card.png, <show-slug>-hero.png …
│   └── people\<last-first>\ portraits
└── site\             generated web root (disposable)
```

`ASSETS_MASTER_PATH` and `OUTPUT_PATH` default to `../assets-master` and `../site`, relative to `crv.gen`.

Show master folders are grouped by genre. The generator looks for a show's folder under its database genre first, then under every genre folder, so a genre change never loses the images. The public URL stays `/shows/<show-slug>/` either way.

Master image names: `<slug>-card.<ext>`, `<slug>-hero.<ext>`. A second variant of the same image adds `-2`, `-3` … (`comedy-card-2.webp`).

## Ground rules

1. **No direct table access.** The API and the generator only call stored procedures/functions in `crv`. Admin logons are the only exception.
2. **Never hard-delete.** Every table has `is_active`, `created_at`, `created_by`, `modified_at`, `modified_by`. Deleting a record means setting `is_active = false`.
3. **The site folder is disposable.** Everything under the generated web root can be erased and rebuilt from the database plus the master images.
4. **SEO first.** Every public page exists as real HTML. JavaScript only enhances it (sorting, filtering, paging, playback). It never supplies content that crawlers need.

## Data flow

```
 assets-master/ (originals)            crv (PostgreSQL)
        │                                   │  stored procs only
        ▼                                   ▼
   ┌─────────────────────── crv.gen ───────────────────────┐
   │  images → WebP sizes     data → Nunjucks templates     │
   │  sitemaps, robots.txt    JSON-LD (schema.org)          │
   └───────────────────────────┬───────────────────────────┘
                               ▼
                       site/  (web root)  ◄──── crv.fe templates, css, js
                               │
              browser ─────────┤
                               └── /api/*  → crv.api → crv (stored procs)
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
- People URLs use first-last (`/people/chester-morris/`). The master image folders keep the last-first convention (`assets-master/people/morris-chester/`).
- Lowercase, hyphen-separated, ASCII. Accented characters are transliterated.

## Images

- Masters live in `assets-master/` and are never served.
- The generator outputs WebP at fixed widths, with descriptive filenames.
- It strips EXIF bloat but keeps the IPTC creator/credit fields and the digital-source-type field (marks AI-generated art).
- Every `<img>` gets `alt`, `width`, `height`, `loading="lazy"` (except the image at the top of the page, which loads first) and `srcset`.
- Text never appears baked into card images. Titles and years are HTML text placed over the art.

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

Every repo has a committed `.env.example` and an uncommitted `.env` per environment (`APP_ENV=dev|production`). Audio location, database connection, site URL and output paths are all set in `.env`.
