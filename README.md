# Weather Chat

A chat page where you ask an LLM about the weather in natural language and get the answer back as a chart in the conversation. Data comes live from [Open-Meteo](https://open-meteo.com/).

> Status: project skeleton. The frontend, API, database and Docker image are wired together; the chat and weather features come next.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19 + Vite, Tailwind CSS, Recharts |
| Backend | Node.js + Express 5 |
| LLM | AI SDK with an OpenAI-compatible provider (Nebius) |
| Validation | zod schemas shared between frontend and backend |
| Database | Postgres (Docker locally, Neon in production) via Drizzle ORM |
| Hosting | One Docker image on Google Cloud Run |

## Project structure

```
apps/
  web/        React app (Vite). In development, /api calls are proxied to the server.
  server/     Express API. In production it also serves the built web app.
    src/db/   Drizzle schema and client; migrations live in apps/server/drizzle/
packages/
  shared/     zod schemas and types used by both web and server
```

`packages/shared` is consumed as TypeScript source during development (the `@app/source` export condition, used by Vite, tsx and the type checker) and as compiled JavaScript in production.

## Running locally

Prerequisites: Node.js 22.12+ and Docker.

```bash
npm install
cp .env.example .env
npm run db:up        # starts Postgres in Docker (host port 5433)
npm run dev          # API on :3000, web app on http://localhost:5173
```

Database migrations run automatically when the server starts.

### Other scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks every workspace |
| `npm test` | Runs the server unit tests (Vitest, no network) |
| `npm run smoke:weather -w @app/server` | Runs the weather service against the live Open-Meteo APIs |
| `npm run eval:prompts -w @app/server [-- model-a model-b]` | Runs example questions through the real LLM and prints tool calls, answers and timings, to compare models |
| `npm run build` | Builds shared, server and web |
| `npm start` | Runs the production build (server + web on :3000) |
| `npm run db:generate` | Generates a migration after changing `apps/server/src/db/schema.ts` |
| `npm run db:studio` | Opens Drizzle Studio to browse the database |
| `npm run db:down` | Stops the local Postgres |

### Running the Docker image

```bash
docker build -t weather-chat .
docker run --rm -p 8080:8080 \
  -e DATABASE_URL=postgres://postgres:postgres@host.docker.internal:5433/weather_chat \
  weather-chat
```

Then open http://localhost:8080.
