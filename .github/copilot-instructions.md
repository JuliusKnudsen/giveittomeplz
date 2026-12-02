# Project Goal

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

- App lives in `app/`: Next.js (App Router) + React + TypeScript on Node.js, Tailwind CSS. Frontend and API routes in one project.
- Must run in a container: `app/Dockerfile` (Next.js `output: "standalone"`, port 8080) and `app/docker-compose.yml`.
- npm is the package manager. On Windows PowerShell use `npm.cmd`/`npx.cmd` (script execution is disabled).
- Validate all input on the server (e.g. Zod). Keep business logic and database access in server code behind a thin data layer so the database can be swapped.
- Database: Google Cloud Firestore (decided). Access it only from server code (Next.js route handlers/server actions) via the Firebase Admin SDK, behind a thin data layer (`repository` module) so it can be swapped later. Firestore security rules deny all direct client access. Use transactions for reservations so an item can only be reserved once. Keep reserver identity out of anything returned to the list owner by default.
- Local development uses the Firebase Emulator Suite (Firestore and Auth), never the production project.
- Auth: only list creators log in; visitors reserve items without an account.
- Next.js here is a new major version: read `app/node_modules/next/dist/docs/` before writing Next.js code (see `app/AGENTS.md`).

# Project Preferences

## Git workflow
- After every set of changes, commit directly to `main` with a clear message.
- Push to `origin main` after committing. If no `origin` remote is configured (currently local-only), skip the push and say so.

## Communication
- Respond concisely.

## Coding
- Prefer TypeScript over JavaScript when the language is not otherwise specified.
