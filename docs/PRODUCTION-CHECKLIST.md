# Production checklist

Twenty checks to pass before Classic Radio Vault goes live, and to run again before any big release.
Walter added this list on 2026-12-26 as a standing reference. The status column was checked against the
repositories and this machine on that date; update it as work lands.

**Status:** ✅ done · 🟡 partly done · ⬜ not started

| # | Check | What it means here | Status (2026-12-26) | Next step |
|---|-------|--------------------|---------------------|-----------|
| 1 | Authentication | Every API data request needs a key (`X-API-Key` or `Authorization: Bearer`); read keys are self-service by e-mailed link. Listener accounts are planned. | 🟡 API done; listener sign-in not built | Design listener sign-in with the listener-accounts work |
| 2 | Authorization | Keys carry scopes (read, build, write); the site's audio key is limited to the site's origin. Only the API touches the database; data changes go in as migrations. | ✅ API | Before launch, review which scope each endpoint needs |
| 3 | Input validation | The API checks slugs, ids and bodies before they reach the database functions. | 🟡 not audited | Go through each endpoint's parameters and reject bad input with a clear 400 |
| 4 | Database transactions | The API wraps multi-step writes in transactions (`Database.php`); every migration runs in `begin`…`commit`, is safe to run twice and ends with a check. | ✅ | — |
| 5 | API rate limiting | Per key: 60 a minute and 5,000 a day by default, reported in `X-RateLimit-*` headers. | ✅ | Decide limits for the public audio key and the key-request endpoint |
| 6 | Error handling | Slim error middleware with our own handler; details hidden unless enabled; errors written to the PHP error log. | ✅ | Confirm error details are off in production |
| 7 | Automated testing | crv.gen: Node tests (92). crv.assets: pytest for the tools. crv.api: PHPUnit (`ApiTest.php`), with one known failure (`testPersonIdentifierSetReplaceAndRefuse`). Tests are run by hand; there is no CI. | 🟡 | Fix the failing API test; run all suites automatically on every PR |
| 8 | Secret management | `.env` files are git-ignored in every repository and none is tracked. The site's audio key is public by design. | 🟡 | Choose where production secrets live on the host; rotate keys at launch |
| 9 | Dependency scanning | Nothing set up (no Dependabot or workflow on any repository). | ⬜ | Turn on Dependabot alerts for crv.api (Composer), crv.gen (npm) and crv.assets (Python tools) |
| 10 | Database migrations | Numbered files in crv.db (`V0001`…), each safe to run twice, rehearsed in a rolled-back transaction, then applied twice. | ✅ | — |
| 11 | Logging & monitoring | API errors go to the PHP error log. Play and usage tracking is planned. No uptime monitoring. | 🟡 | Add uptime checks for the site and API, and an alert on errors |
| 12 | Performance optimization | Static pages; responsive WebP images in several sizes; slow database functions rewritten when found (e.g. `api.people_names`, V0093). | 🟡 | Set a page-weight and load-time budget and measure key pages on a phone |
| 13 | Caching strategy | The site is static files, so it caches well; the generator caches API reads within a build. No CDN or cache headers yet (hosting not chosen; audio on R2 planned). | 🟡 | Set cache headers and a CDN when hosting is chosen |
| 14 | API documentation | OpenAPI 3.1 in `crv.api/docs/openapi.json`, served at `/v1/openapi.json`; README for keys and limits. | ✅ | Check that recent endpoints (`/people/names`, `/shows/{slug}/streams`) are in it |
| 15 | Accessibility | Real buttons and links, alt text, labelled icon buttons; 44-point tap targets in the phone designs. No audit run. | 🟡 | Run a WCAG 2.1 AA audit on the home, show, episode and person pages |
| 16 | Mobile responsiveness | Desktop pages stop shrinking at 880 px. A phone design is in progress (Show, Episode, Home, header and footer screens). | ⬜ | Build the phone layouts and the persistent player from the approved designs |
| 17 | Backup & recovery | Scheduled task "CRV nightly backup" runs `L:\var\backup\crv\backup-crv.ps1` at 02:30 (last run succeeded on 2026-12-25). | 🟡 | Test a full restore; keep a copy off this machine |
| 18 | Rollback strategy | Every change is a git commit on its own PR, so the site can be rebuilt from any earlier commit. Database changes go forward only: undoing one means a new migration, with the backup as a last resort. | 🟡 | Write down the steps to roll back a bad deploy and a bad migration |
| 19 | Code review | Every change goes on a branch and a PR, but PRs are merged straight away with no second reviewer. | ⬜ | Decide who reviews what, at least for API and database changes |
| 20 | Security testing | None run. | ⬜ | Before launch: an automated scan of the API and site (OWASP top 10), and a check of the key-request flow |

## UI features under review

Walter listed these on 2026-12-29 for the website and the phone designs. Each row records what exists today
and the recommended approach. **Decision** marks rows that wait on Walter.

**Status:** ✅ done · 🟡 partly done · ⬜ not started · ❓ waiting on a decision

| # | Feature | Where | Recommended approach | Status (2026-12-29) |
|---|---------|-------|----------------------|---------------------|
| U1 | 404 page | Both | The generator builds `404.html` (header, search box, popular shows, `noindex`); Apache serves it with `ErrorDocument 404`. Also fix the links that already 404: About, the footer links and `/search/`. | ⬜ No 404 page; the preview server sends a bare 404 |
| U2 | Understandable error messages | Both | One short list of messages, each saying what happened and what to do, used by the player, search and later forms. No raw technical errors on screen. | ⬜ The player shows raw messages |
| U3 | Input validation, UI and database | Both | The database decides what is valid (constraints and checks); the API returns errors per field with a plain message; pages mirror the same rules with HTML form checks so mistakes show before sending. Matters most for the admin app and any contact or account forms. Ties in with check 3. | 🟡 12 migrations carry database checks and the API maps them to proper errors; the site has one input (search) |
| U4 | Error tracking | Both | A small API endpoint that stores browser errors, player failures and failed builds in the database (keeps the API-only rule). Alternative: self-hosted GlitchTip. No personal data. Ties in with check 11. | ⬜ None |
| U5 | Sticky header | Both | Desktop: header stays and shrinks after scrolling. Phone: the 60 pt header hides on scroll down and returns on scroll up, since the tab bar stays at the bottom. | ⬜ Not sticky |
| U6 | Hover states | Desktop, tablet | Audit for consistency; every hover gets a matching keyboard-focus style; limit hover to devices with a mouse (`@media (hover: hover)`) so it doesn't stick after a tap. | 🟡 58 hover rules, written ad hoc |
| U7 | Card grows into the next screen | Both | Browser page transitions (cross-document view transitions): the show card grows into the show page's header. A few lines of CSS; Firefox navigates normally. | ⬜ Not used |
| U8 | Loading animation | Both | Only where there's a real wait: the player while audio buffers, and search results. No whole-page loader. | 🟡 The player has a loading state |
| U9 | Animate icons when tapped | Phone | A small press-and-release on tab-bar and play buttons; the active tab's icon fills in. Off when the phone asks for less motion. | ⬜ |
| U10 | Fonts served locally only | Both | EB Garamond is self-hosted. Add a test that fails the build if any page links to Google Fonts. Gaps: Latin subset only (accented names fall back) and no 600 italic. | 🟡 Self-hosted; no build check yet |
| U11 | Search at the bottom right, opening the keyboard | Phone | Clashes with the bottom tab bar and mini-player. Options: search button in the header (as in the phone designs), floating just above the mini-player, or a fifth tab. The search page has to be built first; Pagefind (search index built at generation time, no server) fits. | ❓ Decision: placement |
| U12 | Swipe left and right to switch tabs | Phone | Only applies if the show page uses tabs (phone design A). Competes with the iPhone's edge swipe for Back and the strips that scroll sideways. If used: native snap scrolling in the content area only, tabs stay tappable. | ❓ Decision: design A or B |
| U13 | Like button that buzzes | Phone | Vibration works on Android (Galaxy S24), not on iPhone, which gets the animation only. Belongs to the My Radio tab: save on the phone first, to an account if sign-in comes later. | ❓ Decision: where likes are kept |
| U14 | Switch that bounces when it lands | Both | Build with the first setting that needs a switch (autoplay next episode, theme); reduced-motion fallback. | ⬜ No switches yet |

**Related decision:** a player that keeps playing while moving between pages (like YouTube) does not work on
separate static pages, because the audio stops on each page load. It needs the site to run as one continuous
app, or the player kept in a frame that stays loaded. Decide this before the phone build, since it affects
U7 and the mini-player.

## How to use this list

- Before launch, every row should be ✅ or have a written reason why it isn't needed yet.
- When a UI feature above lands or a decision is made, update its row in the same PR.
- When a change touches one of these areas (a new endpoint, a new secret, a new table), check its row and update the status here in the same PR.
