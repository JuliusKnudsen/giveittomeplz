# GiveItToMePlz

An open-source, ad-free wishlist app. Only list creators need an account; visitors can reserve items anonymously. See [docs/onskeskyen-analysis.md](docs/onskeskyen-analysis.md) for the background.

**Taking over the project (developer or AI assistant)? Start with [docs/HANDOVER.md](docs/HANDOVER.md).**

## Features
- Creators sign in (Firebase Auth), create lists and add wishes (title, link, image, price, note).
- Prices can be filled in automatically from a product link (a price typed by the owner always wins; automatic ones are labelled as from the link or read by AI), and wishes with a link get an automatic, non-binding shop check shown as a traffic light.
- Share a list by link or QR code. Visibility: anyone with the link, or private.
- Visitors open the link **without an account** and reserve a wish, with a name or anonymously. A wish can only be reserved once (atomic transaction), and the reserver can undo it from the same browser.
- The creator never sees who reserved what, so the surprise is kept.
- No ads, no promoted products, and your data is never sold or passed on. Optional Google Analytics statistics run only after a visitor accepts the cookie banner.
- Signed-in users can save other people's lists ("Gemte lister" on the dashboard).
- The site is available in Danish and English. A flag switch in the header sets a `locale` cookie; without it the browser language decides (Danish by default). Texts live in `app/src/lib/i18n/messages/<area>.ts`: Danish is the source, English must have the same keys (checked by the compiler). Use `useT()` in client components and `getT()` on the server.

## Stack
Next.js (App Router, React, TypeScript, Tailwind) on Node.js in `app/`. Data in Google Cloud Firestore behind a thin repository layer (`app/src/lib/repository`); an in-memory implementation is used for local development and tests.

## Run locally
```bash
cd app
npm install
cp .env.example .env.local   # dev login + in-memory data, no Google account needed
npm run dev                  # http://localhost:3000
```
`AUTH_MODE=dev` gives a local-only username login. It is ignored when `NODE_ENV=production`.

## Run with the Firebase emulators
Requires Java 21+ (for the Firestore emulator).
```bash
cd app
npm run emulators            # Firestore :8081, Auth :9099, UI :4000
```
Then in `.env.local` set `DATA_BACKEND=firestore`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8081`, `GOOGLE_CLOUD_PROJECT=demo-giveittomeplz`.

## Sign-in setup (Firebase Auth)
Creators sign in at `/login` with Google, Microsoft, GitHub, or email and password, land on their lists at `/dashboard`, and can protect their account with an authenticator app (TOTP). Provider sign-in uses a **full-page redirect** (no popup). Which social buttons appear is controlled by `NEXT_PUBLIC_AUTH_PROVIDERS` (e.g. `google`); enable a provider in Firebase first, then add it to that list. Email and password is always available. In the Firebase console under **Authentication → Sign-in method**:

1. Enable **Google** and **Email/Password**.
2. **Microsoft**: register an app in Microsoft Entra (App registrations, accounts in any organisation and personal accounts), add a client secret, and paste the client ID and secret into Firebase. Add the redirect URI that Firebase shows.
3. **GitHub**: create an OAuth App (Settings → Developer settings), use the same callback URL, and paste the client ID and secret into Firebase.
4. Add your custom domain under **Authentication → Settings → Authorized domains**.
5. **Authenticator apps**: upgrade the project to Identity Platform (needs billing), then enable **Multi-factor authentication → TOTP**. Users add an app on `/account`. Email/password users must verify their email first.

**Redirect sign-in and your domain.** Browsers block the storage that redirect sign-in relies on when the auth handler is on another site (`<project>.firebaseapp.com`). `next.config.ts` therefore proxies `/__/auth/` to Firebase, so set `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` to your own domain in production (a build arg, see `app/docker-compose.yml`) and register `https://<your-domain>/__/auth/handler` as the callback/redirect URI at Microsoft and GitHub (and as an authorised redirect URI for Google if asked).

**Local testing.** The Auth emulator supports social and email sign-in but **not** TOTP, so authenticator apps can only be tested against a real Firebase project. Set `NEXT_PUBLIC_AUTH_EMULATOR_HOST=localhost:9099` (use `localhost`, not `127.0.0.1`, so the emulator is the same site as the app) and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` for the server.

## Finding people, stars and prices
- **Find a person** (`/search`): people opt in on their account page, and only their name is searchable (never email). Visitors see a person's *public* lists, open one and reserve a gift without an account.
- **Star (⭐)**: mark a wish you want extra much. Starred wishes are shown first and badged.
- **Prices from the link**: "Hent oplysninger fra link" reads title, image and price from the product page (structured data; if there is none and `GEMINI_API_KEY` is set, Gemini reads it from the page text without web search), and an optional toggle keeps the price updated. A price typed by the owner always wins; automatic prices are labelled as coming from the link or read by AI, and shown as approximate with the shop's name. The server fetcher blocks private and internal addresses (SSRF protection).
- **Shop check** (traffic light on wishes with a link): when a wish is saved with a link, the server assesses the shop (`app/src/lib/server/trust/`) from facts it collects itself: known-retailer list, domain age from the public RDAP service (only the domain name is sent), https, and signals on the product page (contact details, terms, returns, privacy policy, CVR number, trust marks, extreme discounts, cheap TLDs). It works without AI; with `GEMINI_API_KEY` Gemini (no Google Search, so the text may be stored) words the findings in Danish and English. It is automatic and non-binding, and results are cached per shop for 24 hours.
- **Cheapest price with AI** (optional): set `GEMINI_API_KEY` to enable a button that asks Gemini with Google Search for the lowest Danish prices. It is interactive only: results are shown to the person who asked, with Google's search suggestions, and are never stored, because Google's grounding terms forbid caching them. Users must confirm they are 18+, and a paid API key is required in the EEA. Pricerunner has no public API, and scraping it would break their terms, so it is not used.

## Support page and funding bar
- `/support` explains that the site is free and open source and lets people give via a **MobilePay Box** link (with QR code) and/or another link such as GoFundMe. Set `MOBILEPAY_BOX_URL` and `DONATION_URL` (https only).
- The bar at the top compares the real running cost for the last 12 months with tips received. It is hidden when there is no real cost data, and it never invents numbers.
- **Costs** are read from your Google Cloud billing export in BigQuery (before tax, after credits). Set it up once: Billing → Billing export → enable the *standard usage cost* export to a BigQuery dataset, then set `BILLING_EXPORT_TABLE` and give the app's service account *BigQuery Job User* (project) and *BigQuery Data Viewer* (dataset). Data starts appearing within about a day.
- **Tips** are typed in by the owner, because neither MobilePay Box nor GoFundMe offers a way to read totals automatically. Put your user id (shown at the bottom of `/account`) in `ADMIN_UIDS`, then enter each month's total at `/admin/funding`.
- Preview with made-up numbers locally using `FUNDING_DEMO=1` (ignored in production, and labelled "Demo-tal").

## Deploying to Google (Firebase App Hosting)
Pushing to `main` on GitHub builds and releases the app (Cloud Build, then Cloud Run behind a CDN); there is no local pipeline to run. One-time setup:

1. Create a Firebase project, upgrade to the Blaze plan, set a **budget alert**, and create Firestore in an **EU region** (it cannot be changed later). Enable Authentication and the providers (see "Sign-in setup").
2. Firebase console → **App Hosting → Create backend**: pick the same region, connect the GitHub repo, set the **root directory to `app`** and the live branch to `main`.
3. Fill in the commented values in [app/apphosting.yaml](app/apphosting.yaml) (Firebase web config, optional features). Secrets go in Secret Manager: `firebase apphosting:secrets:set GEMINI_API_KEY`.
4. Deploy the Firestore rules: `cd app && firebase deploy --only firestore`.
5. App Hosting → **Settings → Domains**: add the custom domain and copy the DNS records it shows into your registrar.
6. Register `https://<your-domain>/__/auth/handler` as the callback at Microsoft and GitHub, and add the domain under Authentication → Settings → Authorized domains.

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, type checks, tests (also against the Firestore emulator) and a build when started by hand (Actions > CI > Run workflow). `.vscode/mcp.json` registers the Firebase MCP server for VS Code; log in first with `firebase login`.

## Visitor statistics and cookie consent
Optional Google Analytics (via Firebase) is switched on by setting `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` (see `app/apphosting.yaml`). Without it there is no banner and no analytics code.
- A banner asks for consent; "Kun nødvendige" and "Tillad statistik" look and work the same. **Nothing from Google Analytics is downloaded until someone accepts.** The choice is stored in the browser (`giveittomeplz:consent`), asked again after a year, and can be changed from the footer ("Cookie-indstillinger"). Withdrawing switches measurement off and deletes the `_ga*` cookies.
- Google signals and ad personalisation are disabled. Analytics is never linked to users or lists.
- In the Google Analytics admin: set data retention to the shortest value (2 months), keep Google signals off, and review the data sharing settings. Single-page navigation relies on Enhanced Measurement ("page changes based on browser history events") being on, which is the default for web streams.
- The public wording is "your data is never sold or passed on to others" and is spelled out on `/privacy`, including the service providers involved (Google hosting, login providers, optionally Google Analytics and MobilePay). Do not claim "no tracking" or "no data sharing" while analytics is enabled.

## Run in a container
```bash
cd app
docker compose up --build    # http://localhost:8080 (in-memory data by default)
```
or
```bash
docker build -t giveittomeplz ./app
docker run -p 8080:8080 giveittomeplz
```
The image uses Next.js standalone output and listens on port 8080 (Cloud Run compatible). `NEXT_PUBLIC_*` values are inlined at build time, so pass them as build args (see `app/docker-compose.yml`). In production set `DATA_BACKEND=firestore` and run with Google credentials (a Cloud Run service account works out of the box).

## Scripts (in `app/`)
- `npm run lint`
- `npm run build` / `npm start`
- `npm test`: unit and API tests (in-memory)
- `npm run test:emulator`: the same suite plus the repository contract tests against the Firestore emulator

## Security notes
- Firestore rules deny all direct client access; everything goes through the server with the Admin SDK.
- Owner endpoints verify a Firebase ID token and return 404 for lists owned by others.
- Wish and image links must be `http(s)`; all input is validated with Zod.
- Not yet implemented: rate limiting on public endpoints (add before launch), App Check.
