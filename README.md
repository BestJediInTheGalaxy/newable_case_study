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
docker run --rm -p 8080:8080 --env-file .env -e PORT=8080 \
  -e DATABASE_URL=postgres://postgres:postgres@host.docker.internal:5433/weather_chat \
  weather-chat
```

Then open http://localhost:8080.

## Deployment

Live at **https://weather-chat-596595951748.europe-west9.run.app**.

One Cloud Run service (`europe-west9`, Paris) runs the Docker image; the database is a Neon Postgres in Frankfurt. The service scales to zero when idle and to at most 3 instances. Migrations run when an instance starts, under a Postgres advisory lock so that instances starting together don't race. Cloud Run doesn't compress responses, so the server does (Brotli or gzip), except the chat's event stream.

Secrets live in Secret Manager: `DATABASE_URL` (the Neon connection string, **direct, not pooled**: the advisory lock needs a session), `NEBIUS_API_KEY` and `NEBIUS_MODEL`. `NEBIUS_BASE_URL` is a plain environment variable set by the deploy script.

### One-time setup

```bash
gcloud config set project newable-case-study
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

# The connection string from Neon, saved in a file without a trailing newline.
gcloud secrets create DATABASE_URL --replication-policy=automatic --data-file=path/to/database-url.txt

# The service runs as its own account, which can only read the three secrets.
gcloud iam service-accounts create weather-chat-run --display-name="Weather chat on Cloud Run"
for SECRET in DATABASE_URL NEBIUS_API_KEY NEBIUS_MODEL; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --member="serviceAccount:weather-chat-run@newable-case-study.iam.gserviceaccount.com" \
    --role=roles/secretmanager.secretAccessor
done
```

### Deploying

```bash
npm run deploy
```

`scripts/deploy.sh` uploads the sources (filtered by `.gcloudignore`), builds the image with Cloud Build, deploys a new revision and prints `/api/health`, which also checks the database. The first run asks to create the Artifact Registry repository for source deploys.
