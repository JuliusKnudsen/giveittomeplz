---
name: developing-web-app
description: "Use when developing, scaffolding, building, or extending a web app: planning features, choosing a stack, structuring frontend/backend code, running and testing the app, and shipping changes."
---

# Developing a Web App

## When to use
Any task that creates or changes a web application (frontend, backend, or both).

## Workflow
1. **Clarify scope**: confirm what the app does and who uses it. If the stack is undecided, propose one (default: TypeScript, Vite frontend, Node.js backend, npm) and confirm before scaffolding.
2. **Scaffold**: use the framework's official scaffolding tool rather than hand-writing boilerplate. Keep the project structure flat and conventional.
3. **Build in small slices**: implement one user-visible feature at a time, end to end (UI, logic, data).
4. **Verify**: run the dev server, build, lint, and tests after each slice. Check UI changes in a browser when possible.
5. **Commit**: commit to `main` with a clear message after each working slice (and push if a remote exists).

## Conventions
- Prefer TypeScript with strict mode enabled.
- Keep configuration in env vars; never commit secrets. Provide a `.env.example` and gitignore `.env`.
- Validate all external input (forms, query params, request bodies) on the server.
- Handle loading, empty, and error states in the UI.
- Keep components small and reusable; separate data access from presentation.
- Add a `README.md` with install, run, build, and test commands.

## Done checklist
- [ ] App builds and runs locally
- [ ] Lint and tests pass
- [ ] No secrets or build artifacts committed (`.gitignore` covers `node_modules`, `dist`, `.env`)
- [ ] README updated
- [ ] Changes committed to `main`
