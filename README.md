# crv.gen

Static site generator for the **Classic Radio Vault**. It reads its data from the [crv.api](https://github.com/phpwalter/crv.api) server with its own key (it never connects to the database), renders the page templates from `crv.fe`, optimizes images from the master folder, and writes the complete web root, sitemaps included.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the five repos fit together.

Related repos: [crv.db](https://github.com/phpwalter/crv.db) · [crv.api](https://github.com/phpwalter/crv.api) · [crv.fe](https://github.com/phpwalter/crv.fe) · [crv.assets](https://github.com/phpwalter/crv.assets)

## Requirements

- Node.js 20+
- The crv.api server running, and a key with the `read` and `build` scopes (`CRV_API_KEY`)

## Setup

```powershell
git clone https://github.com/phpwalter/crv.gen.git
cd crv.gen
npm install
copy .env.example .env      # then edit .env
npm run config              # check the resolved settings
npm test
npm run build               # writes the site to OUTPUT_PATH
npm run serve               # http://localhost:8080/
```

## Commands

| Command | What it does |
|---------|--------------|
| `npm run build` | Full site build |
| `npm run build:home` | Daily rebuild: the home page's featured shows and genres, and each genre page's "More genres"; schedule this once a day |
| `npm run build:queue` | Rebuild only the pages queued by data changes |
| `npm run design` | The design site: see below |
| `npm run images` | Regenerate published images from `ASSETS_MASTER_PATH` |
| `npm run new-show -- mystery "The Shadow"` | Create `crv.assets/shows/<genre>/<slug>/` for one or more shows |
| `npm run serve` | Preview the built site at `SITE_URL` (dev only; also serves audio from `AUDIO_ROOT`) |
| `npm run config` | Print the resolved configuration (password hidden) |

## Layout

```
src/
├── cli.js          command entry point
├── config.js       .env loading and validation
├── lib/            slugs, daily seeded selection, shared helpers
├── data/           data access: api.js (DATA_SOURCE=api) or sample.js (DATA_SOURCE=sample)
├── build/          one module per page type (home.js, …)
├── render/         Nunjucks environment, shared page context, static file copy
├── serve.js        local preview server
├── images/         sharp pipeline: masters → WebP sizes
└── seo/            sitemaps, robots.txt, JSON-LD
test/               node:test unit tests
docs/               architecture notes
ops/windows/        copies of the nightly job scripts
```

## Design site

A small copy for trying a design without building the whole site. It has the home page, every genre page and the shows listed in `design.json`. That file also names the eight actors on its home page. Pages it does not have open on the main site. It copies that site's search indexes too, unless `search` has made its own.

| Command | What it builds |
|---------|----------------|
| `npm run design` | Home, genre pages and each listed show's main page, with the style sheets and scripts |
| `npm run design -- full [slug …]` | The same, and the episode, people and character pages of every listed show, or of the ones named |
| `npm run design -- voices` | The same as `npm run design`, after picking eight other actors |

It needs `MAIN_SITE_URL` (the main site, already built and running), and an `OUTPUT_PATH` and `SITE_URL` of its own. Set them in the shell, not in `.env`: the command stops when `MAIN_SITE_URL` is empty or the same as `SITE_URL`, or when the output folder holds another site, so it cannot write over the main site.

## Scheduled tasks (Windows)

Three Windows scheduled tasks run on the development PC. They run the live copies, not the files in this repo, so after changing one, update the other. The paths in the scripts are specific to that PC.

| Task | Time | Live copy | What it does |
|------|------|-----------|--------------|
| CRV daily featured pages | 12:05 AM | `L:\var\www\crv\daily-pages.ps1` | Starts crv.api if it is off, runs `today` and `build:home`, then stops the API it started |
| CRV nightly backup | 2:30 AM | `L:\var\backup\crv\backup-crv.ps1` | Dumps the `crv` database, copies the dump to OneDrive and checks it, keeps 14 days in each place |
| CRV site servers | At sign-in | `L:\var\www\crv\start-site.ps1` | Keeps the site server (port 8080) and crv.api (port 8081) running, checking every 15 seconds |

## Configuration

All settings are in `.env` (see `.env.example`). Each environment (dev, production) has its own `.env`, and `.env` files are never committed. The audio location (`AUDIO_ROOT`, `AUDIO_URL_BASE`), API address and key, input/output paths and site URL all change between environments.
