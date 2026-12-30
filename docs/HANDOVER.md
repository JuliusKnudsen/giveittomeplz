# GiveItToMePlz – handover guide

Written 2026-12-22 so that any developer or AI assistant can take over the project from the repository alone.
Read this first, then [.github/copilot-instructions.md](../.github/copilot-instructions.md) (the short rules an AI follows
automatically) and [README.md](../README.md) (setup and deployment). **Never put secrets in this file or in the repo.**

---

## 1. What this is

A clean, ad-free wishlist web app for birthdays, Christmas, weddings and so on. It is an alternative to the Danish site
Ønskeskyen, which sells paid link placement and forces every visitor to create a profile.

Principles that must not be broken:

- Only the **list creator** has an account. Visitors open a link and can reserve a gift **without signing up, anonymously if they want**.
- **No ads, no paid placement, no promoted products.**
- The list owner must **never** see who reserved what (the surprise). See section 7.
- Public wording must stay truthful: say "data is never sold or passed on", never "no tracking".
- UI language is Danish with an English translation. Code, comments and docs are English.
- Open source, MIT licence. Repo: https://github.com/JuliusKnudsen/giveittomeplz (public).

Live site: **https://giveittomeplz.dk**

---

## 2. Who the owner is and how they like to work

- The owner is a hobbyist builder (Danish, GitHub user `JuliusKnudsen`), not a professional developer. Explain things plainly.
  They do the steps that need their own accounts, payments or logins; the assistant does everything else.
- **Respond concisely.** Lead with the result, then what they must do (if anything).
- **Commit to `main` and push to `origin main` after every set of changes**, with a clear message. An assistant that adds a co-author trailer uses its own
  identity, never another assistant's.
- Never paste or request secrets in chat. They once pasted API keys into chat; those were treated as exposed and should be rotated (see section 13).
- They care about: a calm, uncluttered UI; things that are "not annoying" (for example bulk-deleting old lists); honesty in public texts.
- Prefer TypeScript. Prefer built-in/official tooling and existing patterns over new dependencies.
- They test the live site themselves in a real browser; assistants cannot sign in to Google in an automated browser.

---

## 3. Tech stack

| Area | Choice |
|---|---|
| App | Next.js 16 (App Router, Turbopack) + React + TypeScript, Node 24 runtime |
| Styling | Tailwind CSS v4, hand-written utility classes in `app/src/app/globals.css` (no component library) |
| Database | Google Cloud Firestore, behind a `Repository` interface (memory implementation for dev/tests) |
| Auth | Firebase Authentication (Google sign-in enabled, email/password enabled), ID token as `Authorization: Bearer` |
| Validation | Zod, on the server, in `app/src/lib/domain.ts` |
| Hosting | Firebase App Hosting (Cloud Run underneath), region `europe-west4` |
| AI | Gemini API (Interactions API), server-side only |
| Tests | Vitest (`npm test`), plus repository contract tests against the Firestore emulator (`npm run test:emulator`) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

**Next.js here is a new major version.** `app/AGENTS.md` says to read `app/node_modules/next/dist/docs/` before writing
Next.js code. Do that. Cache Components is deliberately **off**; public pages use `export const dynamic = "force-dynamic"`.

---

## 4. Repository map

```
.github/
  copilot-instructions.md     short always-on rules for AI assistants (keep it in sync with reality)
  skills/developing-web-app/  repo-level skill: how to build, verify and ship slices
  workflows/ci.yml            lint, types, tests, build, emulator tests
.vscode/mcp.json              registers the Firebase MCP server
docs/
  HANDOVER.md                 this file
  onskeskyen-analysis.md      competitor analysis
app/                          the whole application
  apphosting.yaml             production config and env vars for App Hosting
  firebase.json, .firebaserc  emulator config; default project is the emulator-only "demo-giveittomeplz"
  firestore.rules             deny-all (the server uses the Admin SDK)
  Dockerfile, docker-compose.yml   container build (Next.js standalone output, port 8080)
  .env.example                every environment variable, documented
  src/
    app/                      pages and API routes
      api/                    lists, wishes, reservation, price, profile(s), lookup/*, saved, funding, admin
      dashboard/              creator pages ("Mine lister", list editor with Wishes / List settings tabs)
      l/[id]/                 public list page
      u/[uid]/, search/       people search and public profiles
      login/, account/        sign-in and account settings
      support/, privacy/      funding page, privacy policy
      andet/                  the owner's personal projects (songs), noindex, can be hidden
      admin/, admin/funding/  owner-only control panel and tip entry
      indkob/, todo/          shared shopping lists and todo lists (same code)
    components/               UI (client components); list-editor.tsx, wish-form.tsx, public-wishes.tsx,
                              site-badge.tsx (shop check), price-compare.tsx, particle-field.tsx, ...
    lib/
      domain.ts               types + Zod schemas (single source of truth)
      repository/             types.ts, memory.ts, firestore.ts, shared.ts, index.ts (+ contract tests)
      i18n/                   config, translate, client/server helpers, messages/<area>.ts
      server/                 server-only code (auth, rate-limit, net/safe-fetch, lookup/*, trust/*, ai/*, funding/*)
      price-mode.ts, price-compare.ts   pure UI logic with tests
```

Rule: **Firebase Admin may only be imported in `src/lib/server` and `src/lib/repository`.** All database access goes
through the `Repository` interface so the database can be swapped.

---

## 5. Infrastructure and accounts

Everything below is already set up. Values that are public are listed; secrets are not.

### Google / Firebase

- **Firebase/Google Cloud project id:** `giveittomeplz` (project number `1088080552319`).
- **Plan:** Blaze (pay-as-you-go), required by App Hosting. The billing account is named "Firebase Payment".
- **Firestore:** `(default)` database in `europe-west4`, delete protection **on**, security rules deny all direct client access.
- **Authentication:** Google and Email/Password enabled. Microsoft and GitHub providers exist in code but are **not enabled** in Firebase
  (the UI only shows providers listed in `NEXT_PUBLIC_AUTH_PROVIDERS`, currently `google`).
  Authorized domains include `giveittomeplz.dk`. The Google OAuth client has `https://giveittomeplz.dk/__/auth/handler` as an authorized redirect URI.
  TOTP/authenticator MFA code exists but needs the Identity Platform upgrade, which was skipped.
- **Analytics:** Google Analytics measurement id `G-SXJMYPZCNT`, loaded only after cookie consent.
- **Web API key / app id** in `apphosting.yaml` are public by design (they ship in every page). Restricting the browser API key to the domain is still a to-do.

### Hosting: Firebase App Hosting

- **Backend:** `giveittomeplz`, region `europe-west4`, root directory `app`, runtime nodejs24.
- **Auto-deploys on every push to `main`** on GitHub. A deploy takes roughly 5–7 minutes. Builds run on Google's servers,
  so GitHub Actions problems do not block deployment.
- **Default URL:** https://giveittomeplz--giveittomeplz.europe-west4.hosted.app
- **Instances:** 0–5 (cost ceiling), 1 vCPU, 512 MiB, concurrency 80.
- Values set in the Firebase console override `apphosting.yaml`.

### Domain and DNS

- **Domain:** `giveittomeplz.dk`, registered at **one.com** (renews yearly, about 128 kr.). DNS is managed at one.com.
- **Custom records in place** (do not delete the ACME CNAME, it renews the HTTPS certificate):
  - `A` on the root → `35.219.200.107`
  - `TXT` on the root → `fah-claim=…` (Firebase ownership claim; copy from the Firebase console if it ever needs re-creating)
  - `CNAME` `_acme-challenge_…` → `…authorize.certificatemanager.goog` (certificate validation)
- HTTPS works on the apex. **`www` is not set up** (still points at one.com parking). To add: App Hosting → Settings → Domains → add `www.giveittomeplz.dk` as a redirect to `https://giveittomeplz.dk`.
- Redirect sign-in needs the Firebase auth handler on the app's own domain: `next.config.ts` proxies `/__/auth/` and production sets
  `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=giveittomeplz.dk`.

### Secrets

- Only one secret exists: **`GEMINI_API_KEY`** in Google Secret Manager (currently version 2, bound to the backend, `availability: [RUNTIME]` in `apphosting.yaml`).
- Set it only with the CLI, and give the value only at the prompt or via a file:
  ```
  cd app
  npx.cmd firebase-tools apphosting:secrets:set GEMINI_API_KEY --project giveittomeplz
  npx.cmd firebase-tools apphosting:secrets:set GEMINI_API_KEY --project giveittomeplz --data-file <file> --force
  npx.cmd firebase-tools apphosting:secrets:grantaccess GEMINI_API_KEY --backend giveittomeplz --location europe-west4 --project giveittomeplz
  ```
  **Lesson learned:** when the owner pasted a key at the wrong prompt, the stored value ended up containing extra text, and
  the live site failed instantly (Google rejected the header). Always verify the stored value is exactly one key
  (`firebase-tools apphosting:secrets:access GEMINI_API_KEY`, check only its length/shape, never print it into chat).
  After changing a secret, **push a commit** (an empty one works) so a new rollout picks up the new version.

### AI billing (Gemini API)

- The Gemini API is on **prepaid billing** (Google requires prepay for this billing account; there was no pay-as-you-go choice).
  Check the balance at https://aistudio.google.com/billing. When it reaches zero, every AI call returns HTTP 402
  `payment_required` and the site shows "Prissøgningen mislykkedes".
- Rate/cost guards: 40 comparison searches per user per hour, and a site-wide ceiling of `GEMINI_DAILY_LIMIT` (default 300) per day per instance.
- A Google Cloud **budget alert** is recommended but not confirmed to exist.

### GitHub

- Public repo, single branch `main`, no pull-request workflow. The assistant commits and pushes directly.
- **CI only runs when started by hand** (owner's choice, 2026-12-26): GitHub Actions failed with "account is locked due to a billing issue" even though the account showed $0 owed.
  The account was still locked on 2026-12-25. Always run the checks locally (section 9) rather than relying on CI.

---

## 6. Environment variables

All are documented in `app/.env.example`. In production they live in `app/apphosting.yaml`.

Currently set in production: `DATA_BACKEND=firestore`, `NEXT_PUBLIC_AUTH_PROVIDERS=google`, `NEXT_PUBLIC_SITE_URL`,
`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, the public Firebase web config, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, `TRUSTED_PROXY_HOPS=2`, `OTHER_VISIBILITY=special`, `ADMIN_UIDS` (the owner), and the `GEMINI_API_KEY` secret.

**Not set yet (commented in `apphosting.yaml`):** `SPECIAL_UIDS` (special users are chosen at `/admin` instead), `OPERATOR_NAME`, `CONTACT_EMAIL`, `REPO_URL`, `MOBILEPAY_BOX_URL`, `BILLING_EXPORT_TABLE`.
The privacy page and support page read these; until they are set, the contact/operator details are simply missing.

`TRUSTED_PROXY_HOPS=2` was set from memory. It should be verified on the live site (if all users share one rate-limit bucket, adjust it).

---

## 7. Data model and privacy rules

Firestore layout (access only from server code):

- `lists/{listId}`: `ownerId, title, description, occasionDate, visibility (unlisted | public | private), createdAt, updatedAt`
  - `wishes/{wishId}`: `title, url, imageUrl, price, note, priority (normal | high), autoPrice, priceInfo, siteCheck, position, reservation, ...`
- `profiles/{uid}`: exists **only** for people who opted in to being found by name (search returns only id + display name).
- `users/{uid}/savedLists/{listId}`: bookmarks of other people's lists (account only, max 200, not your own, not private lists).
- Funding tips (entered by the owner at `/admin/funding`).

Privacy rules (enforced in code, covered by tests):

- **Owner never sees reservations.** The owner API uses `toOwnerWish` (no reservation data). The public view uses `toPublicWish`
  (reserver's optional name only; the token hash never leaves the server). When a signed-in owner opens their own shared list, the UI strips reservation state client-side as well.
- Reservations use **transactions**, so a wish can only be reserved once. Reservers undo with a secret token stored in their own browser (`x-reservation-token`), kept hashed on the server.
- Reserver names are visible to other visitors, never to the owner. (An idea that was discussed but **not built**: an optional contact field for the reserver. It carries a privacy risk, so it needs a deliberate decision first.)
- Profiles are opt-in. Only `public` lists appear on a profile.
- Saved lists never expose reservation data and silently skip lists that were deleted or made private.

---

## 8. Features and how they work

**Lists and wishes.** Dashboard "Mine lister" (create, trash button per list, "Select several" bulk delete with a confirmation dialog that focuses *Cancel*).
List editor has two tabs: **Wishes** and **List settings** (with a separate red danger zone for deleting the list). Share by link or QR code.

**Automatic prices.** Paste a product link and the server reads title, image and price from the page (JSON-LD, Open Graph meta tags).

**Prices stay fresh by themselves.** When anyone opens a public list, automatic prices (source `link` or `ai`, wish in auto mode) older than 24 hours are re-read from the shop in the background, and the page refreshes if something changed. A price the owner typed is never touched. Safety limits: at most 8 wishes per call, one refresh at a time per list, per-caller and per-list rate limits, a 6-hour pause after a failed attempt, a sanity band (a new price under 0.3x or over 3x the old one is ignored), and AI is used only when the price was found by AI originally. See `lib/price-refresh.ts`, `lib/server/lookup/refresh.ts` and `POST /api/lists/[id]/refresh-prices`. The owner can still force a refresh with the "Opdatér pris" button. There is no scheduled (cron) refresh: lists nobody opens are not refreshed.
- The price shown is the price **including VAT (moms)**. Prices marked ex-VAT, or an unlabelled amount exactly 1/1.25 of another, are ignored (this fixed a real bug: 479.20 instead of 599).
- A price the owner types **always wins** (veto). The UI shows beneath the price where it came from: manual, fetched from the link, or AI-read.
- `priceInfo.source` is `manual | link | ai`. `ai` means Gemini (no tools) picked the price out of page text we fetched; accepted only if that number appears in the text.
- **Amazon pages are never requested.** Tested 2026-12-25: Amazon answers our server with HTTP 503 and a page saying automated access needs their agreement, for the long and the clean link alike. We respect that instead of working around it. `lib/amazon.ts` turns every Amazon product link into `https://www.amazon.<tld>/dp/<ASIN>` (in the form and, for saving, in `lib/domain.ts`); links from the Amazon app's share button (`amzn.eu`, `amzn.to`, `a.co`) are resolved by reading the redirect only. The name is taken from the link when it carries one, otherwise the owner types it and the AI price comparison finds an indicative price (EUR shown converted as "ca."). The shop check rates Amazon as a known retailer without opening the page. The only allowed way to read Amazon data directly is their Product Advertising API (needs an approved partner account).
- All fetching of user-supplied URLs goes through `lib/server/net/safe-fetch.ts` (SSRF guard: blocks private/metadata addresses, validates redirects, resolves DNS at connect time). **Never fetch user URLs any other way.**

**AI price comparison (on demand, includes Amazon.de).** `components/price-compare.tsx` + `lib/server/lookup/cheapest.ts` + `app/api/lookup/cheapest`.
- It **only runs when the owner presses a button**: "Tjek om den er billigere andre steder" in the wish form, or "Find billigere" on a saved wish (which opens that wish's form with the search running). It used to start by itself; that was removed because every search costs money and `/privacy` says it happens when you press it. A link is optional, a name is required.
- Each press runs **two parallel Gemini searches with Google Search grounding**: one over Danish shops and one aimed only at amazon.de.
  Results are merged and de-duplicated per shop. If one search fails, the other still shows. Amazon.de is always kept in the list when found; EUR prices are shown as DKK plus the original euro amount.
- Learned the hard way: (a) a single search that also had to cover Amazon often skipped it; (b) the `site:amazon.de` operator returns no prices, so the Amazon prompt uses plain phrases ("… amazon.de preis kaufen") and may fall back to idealo.de; (c) searches take 20–35 s now, over 100 s with a loose prompt, so the prompt limits the number of web searches and the timeout is 90 s.
- **Amazon.de prices are recalculated in code** (`amazonPriceInDenmark`): listed euro prices include German VAT (19 %, 7 % for books and food), but Amazon charges Danish VAT (25 %) on delivery to Denmark. The DKK figure from the AI is ignored; the euro amount is used with a fixed 7.46 rate (the krone is pegged). The prompt asks only for Amazon's own price, not other sellers'. idealo.de is only a place where Amazon's price can be read, never a shop.
- Shop names at the end of page titles ("… - POWER.dk") are removed by `lib/product-title.ts`, both when a link is read and before a search.
- Amazon.de coverage is imperfect: it returns nothing for some products (for example Sonos Beam Ultra) rather than guessing.
- **Google's terms forbid storing grounded results or showing them to anyone but the person who asked.** So this flow is interactive only and the comparison itself is never saved. The terms (read 2026-12-25, https://ai.google.dev/gemini-api/terms) do let a user keep an *individual* result they were shown, but not automated collecting of links or using them to crawl shops. So only the one offer the owner picks is saved, as their own data.
- **"Brug prisen"** shows old and new price and link, and lets the owner switch both, use only the price, or cancel. "Fortryd" undoes it in the form, and once more on the wish after saving. The price counts as **manual** (never refreshed) and is labelled "Pris valgt fra prissammenligning (Proshop)", plus where it was seen and the euro amount if converted (`priceChoice` in the API, stored in `priceInfo.store/seenOn/original`). Changing the link re-runs the shop check.
- Offer links go through Google's redirect (`vertexaisearch.cloud.google.com`). `POST /api/lookup/offer-link` reads where that one redirect points, without opening the shop's page. `replacementLink` in `lib/price-compare.ts` rejects comparison sites, front pages and non-product Amazon links; then only the price is used.
- Users must confirm they are 18+ once (stored in `localStorage` key `giveittomeplz:ai-adult`); Google's terms require it. The whole feature is hidden unless `/api/lookup/capabilities` reports `cheapest: true` (i.e. `GEMINI_API_KEY` is set).
- Default model `gemini-4-hydrogen` (override with `GEMINI_MODEL`). `gemini-helium` is faster and also worked in tests.
  Endpoint `https://generativelanguage.googleapis.com/v1beta/interactions` with header `api-revision: 2026-05-20`.

**Shop trust check ("AI-screening").** `lib/server/trust/*`, stored on the wish as `siteCheck`, shown as a green/amber/red badge that opens a dialog (`components/site-badge.tsx`).
- Built from facts the server collects itself: known-retailer allowlist, domain age (RDAP via rdap.org for most TLDs with a custom User-Agent; **Punktum dk whois over port 43 for `.dk`**, because `.dk` has no public RDAP),
  https, contact details, terms of sale, returns, privacy policy, about page, a checksum-valid Danish CVR number, physical stores/opening hours/Danish street address, trust marks, extreme-discount claims, risky TLDs.
- Scoring (`score.ts`): red needs several real red flags and **never** applies to a known retailer or a domain older than 3 years just because the page lacked signals (this fixed a false red on power.dk). Missing stores/address never count against a shop.
- Optional ungrounded Gemini only **words** the findings (Danish and English). The badge says "AI-screening – …" only when that summary exists; otherwise "Automatisk screening – …". It works fully without an AI key.
- Because it is ungrounded and built from our own facts, it **may** be stored and shown to visitors (unlike the comparison above).
- Trustpilot: the dialog links to `trustpilot.com/review/<domain>`. The score and review count are deliberately **not** fetched (no free API, scraping violates their terms).
- Cache: 24 h per host, in memory; routes rate-limited.

**Other features:** people search and opt-in profiles, star ("Ønskes ekstra meget"), saved lists, QR/link sharing, support page and a funding bar
(real costs from a BigQuery billing export, tips typed in by the owner; the bar is hidden when there is no real data, `FUNDING_DEMO=1` shows labelled demo numbers in non-production only),
privacy page, cookie banner with consent-gated Google Analytics, home-page particle effect (`particle-field.tsx`, dots joined by fading lines, recoloured by clicking near them, respects reduced motion).

**The "Andet" section (`/andet`).** The owner's personal projects, separate from the wishlists and linked only from the footer. First page: `/andet/sange`, Danish songs for children, searchable and filterable by theme, with one page per song and no ads or paid links.
- **Who can see it:** `OTHER_VISIBILITY` in `apphosting.yaml`. `special` = locked (now): only special users, chosen by the owner at `/admin`. The footer link disappears, the pages contain no content, `/api/other/*` answers 404 to everyone else, and special users get "Børnesange" (straight to `/andet/sange`) in the top menu and on `/account`. Being special gives no admin rights. `everyone` opens it again. The source code is public on GitHub either way, so the songs are never secret and the rules about lyrics still apply.
- The section is always `noindex, nofollow` (`app/andet/layout.tsx`). It is not blocked in a robots.txt, because then search engines could not see the noindex.
- **Songs** live in `lib/server/other/songs.ts`. `lyrics` only when everyone who wrote words and tune died 70+ years ago (`free` = last death year) or for a documented old folk rhyme; a test enforces this. Everything else has a link only. Special users can add such a text on the song page or from a file (`PUT /api/other/songs/[id]`, stored in `users/_special/songTexts/{songId}`). All special users share and can edit these texts (the owner's household); nobody else can ever read them, also if the section is opened. Never copy those texts into the repository, which is public. Beware of songs that feel old: "Solen er så rød, mor", "Jeg ved en lærkerede" and "Hør, den lille stær" (Harald Bergstedt, d. 1965) are protected through 2035. Link only, because the Danish text could not be confirmed as free: "Der bor en bager" (1948 text by Margrethe Lønborg Jensen, death year unknown), "Hjulene på bussen", "På loftet sidder nissen" (Danish translator unknown). "Den blå anemone" follows Kaj Munk's own term (d. 1944), because the tune was made later for the finished poem; the edition used asks for the credit shown on the page.
- **Reading view:** everything under `/andet/sange` is dim (`.dim-page` in `globals.css` swaps the colour variables), with large letters and A−/A+. The page shows no outside links; `link` in the data is only our source reference. Special users can load many texts at once from a local file ("### Title" above each, `lib/song-file.ts`); the file never belongs in the repository.
- Never put personal details about the owner's family there. The section stores no visitor data, so `/privacy` needed no change.

**Control panel (`/admin`).** For the owner only (`ADMIN_UIDS`); everyone else, special users included, gets a missing page and 404s. Two things: find any account by name, email or id and make it a special user, and switch the special users' pages (songs, shopping, todo) on and off. Off means off for everyone, also people with a link; nothing is deleted. Both are stored in `config/access` and kept in memory for 10 seconds per server (`siteAccess` in `lib/server/admin.ts`). `SPECIAL_UIDS` still works for people who must not be removable there. Accounts are read from Firebase Authentication (`lib/server/users.ts`), where a search reads through up to 10,000 accounts. With the dev login it knows the people who have used the site since the server started. New switchable page: add it to `FEATURES` in `lib/features.ts` and check `featureOn` in its API.

**Shared lists: shopping (`/indkob`) and todo (`/todo`).** The same code with different words (`components/shopping/words.ts`); `kind` in the stored list tells them apart, and both use `/api/shopping`. Special users make lists, shopping lists also from a template (`lib/shopping-templates.ts`). Who may do what is decided by `roleOn` in `lib/shopping.ts`, checked by the server on every request, also the "anything new?" one:
- **The link and its QR code** give everyone who has them `edit`, `view` or `none`, also without signing in. New shopping lists start with `edit`, new todo lists with `none` (private).
- **People** the owner adds get `view` or `edit` and must sign in. They are found by the name on their searchable profile or by exact, confirmed email; the owner then sees the email they typed, never the person's real name. People who are not special users can be added too: they get the page in their menu but cannot make lists. The best of the person's and the link's access counts, so closing the list to someone may also mean closing the link.
- Only the owner renames, deletes and shares.

**Outside programs (`/api/v1`).** The owner of a shopping list makes a key under "Del" > "Adgang for andre programmer" (`list-keys.tsx`), and a program such as Home Assistant uses it as `Authorization: Bearer plz_…`. One key opens one list and nothing else. Only its SHA-256 is stored (`listKeys/{hash}`), so the secret is shown once; at most 10 per list, 120 requests a minute per key. Routes: `lists/{id}` (GET with ETag), `items` (POST), `items/{itemId}` (PATCH, DELETE), `clear-checked` (POST), `suggestions` (GET). Everything they do is in `lib/list-api.ts` (pure) and goes through `workOnShoppingList`, one transaction on the same document as the website, so both see each other's changes. `lib/item-text.ts` splits speech ("500 g hakket oksekød") and decides which names and units are the same. Errors are `{ error: { code, message, field } }` in English. With an `Idempotency-Key`, the answer is kept for 24 hours in `shoppingLists/{id}/answers`; older ones are deleted by the next such request. While a list has a key, it also has a `history` of what is often added, from the website too (`lib/shopping-history.ts`); it is deleted with the last key, and `/privacy` says so. Items have optional `quantity`, `unit` and `note`, which the website shows and edits with the pencil; text typed on the website is not split.

Items are dragged between categories by the dots next to them (`components/shopping/use-drag-item.ts`, pointer events so it also works with a finger). Dropping sends a `move` action, which changes only the category; the pencil does the same with a menu for keyboard users.

A list is one document (`shoppingLists/{secret}`) with a `version`; an open page asks `?since=version` every 2.5 s (one read, 15 s after ten quiet minutes, nothing while hidden). The version also goes up when access changes, so open pages follow along. All changes are small repeatable actions (`applyShoppingAction`, used by both server and browser), so the phone shows them at once, keeps them while offline and may send them twice. Google Analytics never runs on these pages, nor on the login page on the way back to one, because it would record the secret address. Only special users can create lists; opening it to everyone changes what `/privacy` must say, so ask the owner first. Todos from before lists (`users/{uid}/todos`) are moved into a private list the first time their owner opens `/todo`. Never put the owner's actual todos in the repository.

**Language switch.** Flag buttons in the header set a `locale` cookie (1 year, strictly necessary, mentioned on `/privacy`). Without it the browser language decides, Danish by default.

---

## 9. Everyday commands (Windows PowerShell)

PowerShell script execution is disabled on this machine: **use `npm.cmd` / `npx.cmd`**. Node, Git and a JDK were installed with winget; prepend
`C:\Program Files\nodejs` (and `C:\Program Files\Git\cmd`) to `PATH` in a fresh shell. For the Firestore emulator the JDK is at
`C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot\bin`. Use Windows paths with backslashes. Avoid PowerShell-7-only syntax (`&&`, `??`, `?.`).

```
cd C:\Users\juliu\source\GiveItToMePlz\app
npm.cmd run dev                 # http://localhost:3000 (set AUTH_MODE=dev, NEXT_PUBLIC_AUTH_MODE=dev, DATA_BACKEND=memory for a local dev login)
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd test                    # Vitest (about 365 tests)
npm.cmd run build               # production build, run before pushing larger changes
npm.cmd run emulators           # Firestore :8081, Auth :9099, UI :4000 (needs Java 21+)
npm.cmd run test:emulator       # also runs repository contract tests. The latest firebase-tools needs Java 25; with the installed JDK 21 use:
npx.cmd -y firebase-tools@14 emulators:exec --only firestore "npx vitest run src/lib/repository"
```

Before every push run lint, `tsc --noEmit`, tests and (for bigger changes) the build. Commit to `main` and push.

Git notes: pushing prints a red `NativeCommandError` in PowerShell because git writes progress to stderr. Look for the line
`oldsha..newsha  main -> main`; that means it worked. CRLF warnings are harmless.

**Local dev login:** with the dev env vars set, any user name works; the token is `Bearer dev:<name>` and the browser keeps the user in
`localStorage` key `giveittomeplz:dev-user`. It is ignored when `NODE_ENV=production`. The in-memory repository is a singleton, so restart the dev server after changing repository code.

**Firebase CLI** (logged in as the project owner; use `npx.cmd firebase-tools …` from `app`): `apphosting:backends:list`, `apphosting:secrets:*`,
`firestore` and `deploy --only firestore:rules` (rules are already deployed).

**Reading live logs:** the Firebase CLI has no log command for App Hosting. Cloud Run request logs can be read with the Cloud Logging REST API
(`POST https://logging.googleapis.com/v2/entries:list`, filter `resource.type="cloud_run_revision"`), using the access token the Firebase CLI keeps after login.
That is how the instant-502 caused by the corrupted secret was found. `gcloud` is not installed.

---

## 10. Internationalisation (i18n)

Every user-visible string goes through `src/lib/i18n`. Never hardcode UI text.

- Messages live in `src/lib/i18n/messages/<area>.ts` as `defineArea({ da: {...}, en: {...} })`. Danish is the source of truth; **English must have exactly the same keys** (the compiler enforces this).
  Areas: `common, home, auth, lists, visitor, trust, people, support, privacy, api, saved, other`.
- Use keys as `t("area.key")` with `{placeholders}`; use `rich()` when a message contains links.
- Client components: `const { t, rich, locale } = useT()` from `@/lib/i18n/client`. Server components and pages: `await getT()` from `@/lib/i18n/server`. Route handlers: `translatorFor(request)`.
- API error **codes** stay stable and machine-readable; only the human message is localised. UI maps `error.code` to a translation, falling back to `common.genericError`.
- Dates, prices and numbers: use `src/lib/format.ts` and pass `locale`.
- `privacy` and `api` areas are server-only and are not sent to the browser.

---

## 11. Tooling, MCP servers and skills

**In the repo**
- **Firebase MCP server**, registered in `.vscode/mcp.json`: `npx -y firebase-tools@latest mcp --dir ${workspaceFolder}/app`. Log in first with `firebase login`.
  (The CLI route also works and is what has mostly been used.)
- **Repo skill** `.github/skills/developing-web-app/SKILL.md`: workflow for building in small slices, verifying, and committing to `main`.
- **`.github/copilot-instructions.md`**: always-on project rules for AI assistants.
- **`app/AGENTS.md`**: Next.js "read the bundled docs first" notice (written by `next dev`).

**On the owner's machine only (not part of the repo)**
- VS Code with GitHub Copilot. Other MCP servers present there: GitHub MCP, Home Assistant MCP, Pylance MCP. The Home Assistant and Pylance servers are unrelated to this project.
- User-level skills/plugins are installed (Python tooling, Home Assistant best practices, TypeScript setup, a canvas creator and others). None are needed for this project.
- An integrated browser tool was used to test the UI. Known limits: normal click actions often time out on a stability check (use a DOM `click()` via script instead);
  Google blocks automated sign-in; some shops (Elgiganten) rate-limit with HTTP 429 or block bots.

---

## 12. Gotchas and hard-won lessons

- Google's grounded-search results must never be stored or shown to others. The comparison feature is deliberately ephemeral.
- Elgiganten and similar shops block unknown clients; the price lookup may fail for them. The price field then stays empty for the owner to fill in. Do not hammer shops while testing.
- Redirect sign-in (`signInWithRedirect`, never popups) needs the auth handler on the app's own domain; locally the Auth emulator host must be `localhost:9099`, not `127.0.0.1`.
- The Auth emulator cannot test TOTP MFA.
- Tailwind v4 needs `@utility` for custom classes used with `@apply`.
- `rdap.org` refuses requests without a User-Agent (HTTP 403). `.dk` age comes from whois (port 43), not RDAP.
- Test files that touch the network must mock it. The trust tests mock `node:net` so no test can reach the real whois server.
- The `create` file tool cannot overwrite an existing file. Use edit, or write a temp file and move it into place.
- The Firebase `secrets:set` prompt: only paste the key at the "Enter a value" prompt, never at "Ok to proceed?".
- Leaving a dev server running in a background shell is fine, but stop it when done.

---

## 13. Open items and ideas

**Needs the owner**
- Rotate/delete the Gemini API keys that were pasted into chat earlier, at https://aistudio.google.com/apikey (keep only the one stored in Secret Manager, or create a fresh one and re-set the secret).
- Create a Google Cloud budget alert (Billing → Budgets) so AI/hosting costs cannot surprise them. Watch the prepaid Gemini balance.
- Add the `www` redirect domain in App Hosting.
- Provide the values for `OPERATOR_NAME`, `CONTACT_EMAIL`, `REPO_URL`, `MOBILEPAY_BOX_URL`, and set them in `apphosting.yaml`.
- Verify the AI comparison and AI shop summary on the live site after the latest secret fix, and confirm GitHub Actions billing is resolved.
- Restrict the browser API key to the domain; set up the BigQuery billing export for the funding bar (`BILLING_EXPORT_TABLE`).

**Not built yet**
- Account deletion from the UI; Open Graph preview images; Playwright end-to-end tests; a scheduled (cron) price refresh for lists nobody opens (refresh-on-view exists); gift-idea suggestions (AI, server-side).
- Optional sign-in with Microsoft/GitHub (enable in Firebase, add to `NEXT_PUBLIC_AUTH_PROVIDERS`); TOTP MFA (needs Identity Platform).
- Design pass (the UI is warm off-white with one rose accent; ideas: a mock list card on the home page, a proper icon set instead of emoji, tinted sections, skeleton loaders, dark mode).
- "Delete list" inside the editor still uses the browser's `window.confirm`; it could use the nicer `ConfirmDialog` from the dashboard.
- Optional reserver contact field (see section 7) – needs a privacy decision first.
- Make the site log the real upstream reason when an AI call fails (today every failure shows the same generic message).

---

## 14. Quick start for a new assistant

1. Read this file, `.github/copilot-instructions.md`, `README.md`, `app/AGENTS.md`, and the Next.js docs in `app/node_modules/next/dist/docs/` for anything you touch.
2. `cd app`, install with `npm.cmd ci` if `node_modules` is missing, then `npm.cmd test` to see that everything is green.
3. Work in small slices. After each slice: lint, `tsc --noEmit`, tests, check UI changes in a browser, commit to `main`, push.
4. Keep documentation in sync: update the Status section of `.github/copilot-instructions.md` and this file when facts change.
5. Ask the owner (concisely) before anything that costs money, touches their accounts, or changes public wording about privacy.
