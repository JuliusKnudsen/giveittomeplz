# Project Goal

> New to this project? Read [docs/HANDOVER.md](../docs/HANDOVER.md) first: accounts, hosting, domain, secrets, MCP servers, workflow, gotchas and open items.

Build a clean, ad-free wishlist web app (for birthdays, etc.) as an alternative to the Danish site "Ønskeskyen", which is cluttered with paid commercial link placement (highest payer shown on top) and forces users to create a profile.

Core requirements:
- Only the **list creator** needs an account/user. Visitors view lists and interact without signing up.
- Visitors can **reserve/select items** on a list, **anonymously if they wish**.
- No paid link placement, no promoted products, no forced profiles.
- UI language is likely Danish (confirm); code, comments, and docs in English.

Direction:
- Open source (MIT license). Host on Google Cloud (Cloud Run container, or Firebase App Hosting) with a custom domain.
- Most modern design and AI tooling. Open to an AI agent/assistant on the site (e.g. Gemini integration, such as suggesting gift ideas or filling in item details from a link). Call AI APIs server-side only.

# Decided Stack

- App lives in `app/`: Next.js (App Router) + React + TypeScript on Node.js, Tailwind CSS (hand-written utility classes in `globals.css`, no component library yet). Frontend and API routes in one project. UI language is Danish with an English translation: every user-visible string goes through the i18n layer (`src/lib/i18n`, `t("area.key")`), never hardcoded.
- Must run in a container: `app/Dockerfile` (Next.js `output: "standalone"`, port 8080) and `app/docker-compose.yml`.
- npm is the package manager. On Windows PowerShell use `npm.cmd`/`npx.cmd` (script execution is disabled). Node, Git and a JDK were installed via winget; the JDK is at `C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot\bin` and may need adding to PATH for the Firestore emulator.
- Cache Components is deliberately off (`next.config.ts`); public pages use `export const dynamic = "force-dynamic"`.
- Validate all input on the server with Zod (`src/lib/domain.ts`). Keep business logic and database access in server code behind the `Repository` interface (`src/lib/repository`) so the database can be swapped. Never import Firebase Admin outside `src/lib/server` and `src/lib/repository`.
- Database: Google Cloud Firestore (decided). Layout: `lists/{listId}` with a `wishes/{wishId}` subcollection. Access only from server code via the Firebase Admin SDK. Firestore security rules deny all direct client access. Reservations use transactions so a wish can only be reserved once. `DATA_BACKEND=memory` (default outside production) uses an in-memory repository.
- Reservation privacy: the owner API (`toOwnerWish`) must never include reservation data; visitors get `toPublicWish` (no token hash). Reservers undo with a secret token kept in their browser (`x-reservation-token`), stored hashed.
- Auth: only list creators log in (Firebase Auth, ID token as `Authorization: Bearer`). Providers: Google, Microsoft, GitHub, email/password, plus TOTP authenticator-app MFA (needs Identity Platform; the Auth emulator cannot test TOTP). Login is a dedicated `/login` page (redirect sign-in via `signInWithRedirect`, never popups); signed-out visitors to protected pages are sent to `/login?next=...` (validate `next` with `safeNextPath`) and land on `/dashboard`. Sign-in logic and the MFA challenge live in `components/auth-provider.tsx`; error mapping in `lib/auth-errors.ts`; enrolment UI on `/account`. Redirect sign-in needs the auth handler on the app's own site: `next.config.ts` proxies `/__/auth/`, set `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` to the app domain in production, and use `NEXT_PUBLIC_AUTH_EMULATOR_HOST=localhost:9099` (not 127.0.0.1) locally. Visitors reserve without an account. `AUTH_MODE=dev` + `NEXT_PUBLIC_AUTH_MODE=dev` enables a local-only dev login and is ignored when `NODE_ENV=production`.
- Search and profiles: profiles are opt-in (`profiles/{uid}` exists only for people who chose to be found); search returns only id + display name and is rate limited. List visibility is `unlisted | public | private`; only `public` lists appear on a profile.
- Prices: server-side fetching of user-supplied URLs must go through `lib/server/net/safe-fetch.ts` (blocks private/metadata addresses, validates redirects, resolves DNS at connect time). A link fills the price automatically; a price the owner types always wins (veto). Wishes record `priceInfo.source`: `manual`, `link` (read from the page's data) or `ai` (Gemini, no tools, picks the price out of page text we fetched; accepted only if the number appears in the text), and the UI says which underneath the price. Amazon does not allow automated page reads, so its pages are never requested: `lib/amazon.ts` cleans the links to `/dp/<ASIN>` and the AI comparison supplies an indicative price. Gemini grounded (Google Search) results must NEVER be stored or shown to anyone but the requester (Google's terms), so the AI "cheapest price" flow stays interactive; only the single offer the owner picks ("Brug prisen": price, and link if they say so, with undo) is saved, as a manual price labelled with its shop.
- Shop check: `lib/server/trust/*` builds a green/amber/red assessment (`Wish.siteCheck`) from facts we collect ourselves (known-retailer list, domain age via RDAP or Punktum whois for .dk, https, contact/terms/returns/CVR on the page, extreme discounts, risky TLDs); optional ungrounded Gemini only words the findings (da+en). Works without an AI key. Red is reserved for several real red flags, and never for a known retailer or a domain older than 3 years on missing page signals alone.
- Funding bar: costs come from the Cloud Billing export in BigQuery (`lib/server/funding/costs.ts`), tips are entered by the owner at `/admin/funding` (admins listed in `ADMIN_UIDS`). Never show invented numbers: with no real cost data the bar is hidden (`FUNDING_DEMO=1` is the only exception, non-production only, labelled "Demo-tal"). Payment links come from runtime env vars and must be https.
- Rate limits live in `lib/server/rate-limit.ts` (per-instance, best-effort).
- Analytics: optional Google Analytics via Firebase, loaded only after consent (`components/analytics.tsx`, `lib/consent*.ts`), with ad features off. Public wording must stay truthful: say "data is never sold or passed on" (not "no tracking" or "no data sharing"), and keep `/privacy` in sync with what is actually enabled.
- Local development uses the Firebase Emulator Suite (Firestore and Auth), never the production project. The `demo-giveittomeplz` project id is emulator-only.
- Tests: `npm test` (Vitest). `npm run test:emulator` also runs the repository contract tests against the Firestore emulator. Run both when changing the repository layer.
- Next.js here is a new major version: read `app/node_modules/next/dist/docs/` before writing Next.js code (see `app/AGENTS.md`).

# Status

Done: domain model, repository (memory + Firestore), API routes, creator dashboard, public list page with anonymous reservations, QR/link sharing, Dockerfile, tests, an API with keys for shopping lists (`/api/v1`, for Home Assistant), login (Google/Microsoft/GitHub/email, TOTP MFA), people search + public profiles, star tag, link price lookup (SSRF-safe), optional Gemini cheapest-price search, rate limiting, support page and funding bar, privacy page, MIT license, CI workflow, `apphosting.yaml`, Danish/English language switch (flag buttons, `locale` cookie, typed messages in `src/lib/i18n`), saved lists for signed-in users (`users/{uid}/savedLists/{listId}`), automatic prices from links (VAT-aware), clean Amazon links, shop trust check, AI price comparison incl. Amazon.de on a button press, in the wish form and on saved wishes (two parallel grounded searches, interactive only, never automatic), switching a wish to a found offer with undo, list editor tabs, bulk list deletion with confirmation, home-page particle effect, personal "Andet" section at `/andet` with Danish children's songs (noindex, hidden from all but `ADMIN_UIDS` unless `OTHER_VISIBILITY=everyone`; full lyrics only for public-domain songs; no personal details), Gemini key as an App Hosting secret, Firebase MCP config (`.vscode/mcp.json`).
Domain: giveittomeplz.dk (registered at one.com), live on Firebase App Hosting with HTTPS and Google sign-in. Firebase project: `giveittomeplz` (Firestore `(default)` in europe-west4 with delete protection and deny-all rules deployed). Not done yet: billing export + tip entry in production, `www` redirect, Open Graph preview images, e2e (Playwright) tests, account deletion from the UI, scheduled background price refresh, gift-idea suggestions.

# Project Preferences

## Git workflow
- After every set of changes, commit directly to `main` with a clear message.
- Push to `origin main` after committing. If no `origin` remote is configured (currently local-only), skip the push and say so.

## Communication
- Respond concisely.

## Coding
- Prefer TypeScript over JavaScript when the language is not otherwise specified.
