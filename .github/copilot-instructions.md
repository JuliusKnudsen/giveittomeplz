# Project Goal

Build a clean, ad-free wishlist web app (for birthdays, etc.) as an alternative to the Danish site "Ønskeskyen", which is cluttered with paid commercial link placement (highest payer shown on top) and forces users to create a profile.

Core requirements:
- Only the **list creator** needs an account/user. Visitors view lists and interact without signing up.
- Visitors can **reserve/select items** on a list, **anonymously if they wish**.
- No paid link placement, no promoted products, no forced profiles.
- UI language is likely Danish (confirm); code, comments, and docs in English.

Direction (initial thoughts, not final decisions):
- Host on Google (e.g. Google Cloud / Firebase) and buy a custom domain.
- Prefer Microsoft-ecosystem languages/tools: TypeScript and React.
- Most modern design and AI tooling. Open to an AI agent/assistant on the site (e.g. Gemini integration, such as suggesting gift ideas or filling in item details from a link). Evaluate options before committing.
- Stack is still undecided; propose and confirm before scaffolding.

# Project Preferences

## Git workflow
- After every set of changes, commit directly to `main` with a clear message.
- Push to `origin main` after committing. If no `origin` remote is configured (currently local-only), skip the push and say so.

## Communication
- Respond concisely.

## Coding
- Prefer TypeScript over JavaScript when the language is not otherwise specified.
