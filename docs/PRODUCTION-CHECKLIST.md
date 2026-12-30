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

## Compliance checklist

Twenty legal, privacy and fairness checks Walter added on 2026-12-29, plus four (C21 to C24) that the review turned up.
Status was checked that day against the redesign copy (not online yet), its API and the live database.
This list shows gaps. It can't certify that the site is legally compliant; have a lawyer look at C21 and at the final policy texts.

**Status:** ✅ done · 🟡 partly done · ⬜ not started · ➖ not needed now (the reason is given)

| # | Check | What was found | Status (2026-12-29) | Next step |
|---|-------|----------------|---------------------|-----------|
| C1 | Privacy policy | Drafted at `/privacy/` on the redesign copy. It describes the live site as Walter decided on 2026-12-29: run by "Classic Radio Vault", recordings from its own servers, requests answered within 30 days. | 🟡 | Add GoatCounter (the analytics tool Walter chose) just before it goes live. Lawyer to read it, including whether the operator name is enough |
| C2 | Terms of service | Drafted at `/terms/` on the redesign copy (2026-12-29), including terms for curators and what they send in. It does not say which law applies. | 🟡 | Walter to approve the text and name the governing law. Lawyer to read it |
| C3 | Refund policy | Nothing is sold and no payment code exists. | ➖ | Add one before taking any payment or paid membership |
| C4 | Cookie policy | `/cookies/` says the site sets none. Checked on 13 sample pages and while playing an episode: no cookies or browser storage, from the site or from the two outside services. | 🟡 | Walter to approve the text. Update it before anything is stored in the browser |
| C5 | Cookie consent banner | Nothing to consent to today (C4). Play counting and analytics are planned. | ➖ | Choose a kind that stores nothing in the browser. The current play-count design uses a random browser id, which would change the cookie notice and may need consent |
| C6 | Form consents | The curator form says the email is used only to reply. It has no link to a privacy policy. There are no pre-ticked boxes. | 🟡 | Link the policy and the terms beside the Send button |
| C7 | Collect only needed data | The curator form asks for little. API key requests also store the full IP address. Walter set 3 months for applications from people who do not become curators; the live database allows the deletion since 2026-12-29 (V0118), but nothing runs it yet. | 🟡 | Run `crv.api/bin/delete-old-applications.php` once a day on the server. Decide how long to keep API key requests, and whether the IP address is needed |
| C8 | Third-party code and services | No trackers, ads or SDKs. All fonts are served by the site (2026-12-29), so no page contacts Google. Playing an episode still uses `stream.cbsrmt.com`, which is for testing only. | 🟡 | Move the recordings to Classic Radio Vault's own servers before launch |
| C9 | Dark patterns | None found in the templates: no forced sign-up, countdowns, pre-ticked boxes or pop-ups. | ✅ | Check again when listener accounts are added |
| C10 | Hidden fees | Nothing costs money. | ➖ | Revisit with C3 |
| C11 | Fake reviews | The site has no reviews. It does show **made-up play counts** under "Most played": all 195,001 daily rows are sample data, with no real ones. | ⬜ | Kept for design work for now (Walter, 2026-12-29). Run `select stats.clear_sample();` and rebuild before launch. The section then says there are not enough plays yet |
| C12 | Unsupported claims | The home page says 25 shows have recordings "in the collection", but visitors can play only one of them (CBS Radio Mystery Theater, 787 episodes). | 🟡 | Reword it, or make clear which shows can be played |
| C13 | Alt text | All 8,086 images on 1,279 built pages have an alt attribute; 3,562 are deliberately empty, for decoration. | ✅ | Spot-check that the empty ones really are decoration |
| C14 | Color contrast | The automatic scan (WCAG 2.1 AA) found no failures on 13 pages at two sizes. It could not judge text over pictures and gradients: 8 to 63 items a page. | 🟡 | Check those by eye |
| C15 | Keyboard navigation | On the same 13 pages the first 25 Tab stops all show a focus outline, starting with "Skip to content". | 🟡 | Walk through the player, menus and form by keyboard and with a screen reader |
| C16 | Business details | `/about/`, `/help/` and `/contact/` are drafted on the redesign copy (2026-12-29), with support@crv.pro as the only contact. No owner name anywhere. | 🟡 | Walter to approve the text and add who runs the site and how it began, if that should be public. Make sure the mailbox receives mail |
| C17 | Age consent for kids | Curators must be 18 or older (Walter, 2026-12-29). The form has a required "I confirm I am 18 or older" box that starts unticked; the date is recorded, no date of birth is asked for. The privacy policy says the site is not aimed at children. On the live database since 2026-12-29 (V0120). | 🟡 | The rule is in the drafted terms. Ask the lawyer about the EU rules on minors |
| C18 | Unsubscribe link | No newsletter or marketing email. The only email sent is the API key link the person asked for. | ➖ | Required once any newsletter or announcement goes out |
| C19 | License stock images | No stock images are recorded. 826 portraits of people are marked public domain, but none has a source or credit saved. | ⬜ | Record where each portrait came from; replace any that can't be shown to be free to use |
| C20 | Data deletion option | The privacy policy tells people to email support@crv.pro and promises an answer within 30 days. An application can be deleted on request: set its `status` to `declined`, then delete the row. | 🟡 | Set up the mailbox; write the same steps for `crv.api_signup` and `crv.api_key` |
| C21 | Rights to the recordings *(added)* | Every playable episode is CBS Radio Mystery Theater, 1974 to 1982, too recent to be out of copyright by age, and streams from someone else's server. The dated recordings on hand for other shows start in 1937, and none of those is old enough for US sound recording protection to have run out ([17 USC 1401](https://www.law.cornell.edu/uscode/text/17/1401)): the earliest ends after 2037, or in 2067 if never formally published. No permission or license is recorded. | ⬜ | Walter: cbsrmt.com is for testing only and will not be used live (2026-12-29). Live recordings will come from Classic Radio Vault's own servers. Get legal advice on the recordings themselves before launch. Section 1401(c) has a route for some noncommercial uses of pre-1972 recordings |
| C22 | Artwork rights and AI credit *(added)* | 1,440 episode and character pictures are recorded as AI-generated. Character pages show that credit, and the About page says many pictures are made with AI; episode pages carry it only in hidden page data. Show and genre artwork has no rights record in the database. | 🟡 | Show the credit on episode pages; record where show artwork came from |
| C23 | Copyright complaints *(added)* | The Contact page says how to report a copyright concern (support@crv.pro, "Copyright" in the subject line). No agent is registered. | 🟡 | Before accepting curator uploads, register an agent with the [US Copyright Office](https://www.copyright.gov/dmca-directory/) |
| C24 | Details about living people *(added)* | 58 people born after 1926 have a birth date and no recorded death, 51 of them with the exact day. Some have probably died. | 🟡 | Consider showing only the year for anyone who may be living, and offer a way to ask for corrections |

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
