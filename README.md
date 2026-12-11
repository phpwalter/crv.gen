# crv.gen

Static site generator for the **Classic Radio Vault**. It reads the `crv` PostgreSQL database (stored procedures only), renders the page templates from `crv.fe`, optimizes images from the master folder, and writes the complete web root, sitemaps included.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the five repos fit together.

Related repos: [crv.db](https://github.com/phpwalter/crv.db) · [crv.api](https://github.com/phpwalter/crv.api) · [crv.fe](https://github.com/phpwalter/crv.fe) · [crv.assets](https://github.com/phpwalter/crv.assets)

## Requirements

- Node.js 20+
- Access to the `crv` database as a role that may only `EXECUTE` the generator's functions

## Setup

```powershell
git clone https://github.com/phpwalter/crv.gen.git
cd crv.gen
npm install
copy .env.example .env      # then edit .env
npm run config              # check the resolved settings
npm test
```

## Commands

| Command | What it does |
|---------|--------------|
| `npm run build` | Full site build |
| `npm run build:home` | Rebuild `index.html` only (daily featured shows and genres); schedule this once a day |
| `npm run build:queue` | Rebuild only the pages queued by data changes |
| `npm run images` | Regenerate published images from `ASSETS_MASTER_PATH` |
| `npm run new-show -- mystery "The Shadow"` | Create `crv.assets/shows/<genre>/<slug>/` for one or more shows |
| `npm run config` | Print the resolved configuration (password hidden) |

## Layout

```
src/
├── cli.js          command entry point
├── config.js       .env loading and validation
├── lib/            slugs, daily seeded selection, shared helpers
├── data/           stored-procedure calls (one module per entity)
├── render/         Nunjucks environment, page builders
├── images/         sharp pipeline: masters → WebP sizes
└── seo/            sitemaps, robots.txt, JSON-LD
test/               node:test unit tests
docs/               architecture notes
```

## Configuration

All settings are in `.env` (see `.env.example`). Each environment (dev, production) has its own `.env`, and `.env` files are never committed. The audio location (`AUDIO_ROOT`, `AUDIO_URL_BASE`), database connection, input/output paths and site URL all change between environments.
