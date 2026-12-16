# GiveItToMePlz

An open-source, ad-free wishlist app. Only list creators need an account; visitors can reserve items anonymously. See [docs/onskeskyen-analysis.md](docs/onskeskyen-analysis.md) for the background.

## Features
- Creators sign in (Firebase Auth), create lists and add wishes (title, link, image, price, note).
- Share a list by link or QR code. Visibility: anyone with the link, or private.
- Visitors open the link **without an account** and reserve a wish, with a name or anonymously. A wish can only be reserved once (atomic transaction), and the reserver can undo it from the same browser.
- The creator never sees who reserved what, so the surprise is kept.
- No ads, no promoted products, no tracking.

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
Creators can sign in with Google, Microsoft, GitHub, or email and password, and can protect their account with an authenticator app (TOTP). In the Firebase console under **Authentication → Sign-in method**:

1. Enable **Google** and **Email/Password**.
2. **Microsoft**: register an app in Microsoft Entra (App registrations, accounts in any organisation and personal accounts), add a client secret, and paste the client ID and secret into Firebase. Add the redirect URI that Firebase shows (`https://<project>.firebaseapp.com/__/auth/handler`).
3. **GitHub**: create an OAuth App (Settings → Developer settings), use the same callback URL, and paste the client ID and secret into Firebase.
4. Add your custom domain under **Authentication → Settings → Authorized domains**.
5. **Authenticator apps**: upgrade the project to Identity Platform (needs billing), then enable **Multi-factor authentication → TOTP**. Users add an app on `/account`. Email/password users must verify their email first.

The Auth emulator supports social and email sign-in but **not** TOTP, so authenticator apps can only be tested against a real Firebase project.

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
