# Vercaly.ai

AI-powered resume analysis, job matching and skill-gap insights.

## Setup

```bash
cp .env.example .env.local   # fill in MONGODB_URI
npm install
npm run dev
```

## Scripts

`dev` · `build` · `lint` · `typecheck` · `test` · `format`

## Layout

- `src/app` – routes (pages + `api/v1` route handlers)
- `src/server` – server-only code: db, models, repositories, services, ai (`import "server-only"`)
- `src/components` – `ui/` (shadcn), `shared/`, `features/`
- `src/lib` – isomorphic utils and Zod schemas
