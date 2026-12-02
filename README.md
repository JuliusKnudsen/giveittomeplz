# GiveItToMePlz

An open-source, ad-free wishlist app. Only list creators need an account; visitors can reserve items anonymously. See [docs/onskeskyen-analysis.md](docs/onskeskyen-analysis.md) for the background.

## Stack
Next.js (React + TypeScript, Tailwind) on Node.js, in `app/`.

## Run locally
```bash
cd app
npm install
npm run dev        # http://localhost:3000
```

## Run in a container
```bash
cd app
docker compose up --build   # http://localhost:8080
```

or

```bash
docker build -t giveittomeplz ./app
docker run -p 8080:8080 giveittomeplz
```

The image uses Next.js standalone output and listens on port 8080 (Cloud Run compatible).

## Scripts (in `app/`)
- `npm run lint`
- `npm run build`
- `npm start`
