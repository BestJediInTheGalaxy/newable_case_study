# Newable Case Study - Weather Chat

Chatbot météorologique dont les données proviennent de https://open-meteo.com.

Le but était d'implementer tous les points du case study, ce qui a été fait sauf pour l'authentification.

## Lien : https://weather-chat-596595951748.europe-west9.run.app/


## Pour lancer en local
Prérequis : Node.js 22.12+, Docker

```bash
npm install
cp .env.example .env
npm run db:up
npm run dev          # http://localhost:5173
```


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


## Infra

L'app est un conteneur Docker déployé en tant que service avec Google Cloud Run, serveurs de Paris, la limit max en nombre d'instances est 3. La base de données est PostgreSQL de Neon.tech, serveur de Francfort. Les migrations de données ont lieu au démarrage d'instance sur GCP.

<img width="3168" height="2634" alt="image" src="https://github.com/user-attachments/assets/9c51a8b7-ac52-46a8-9765-0fcd8c85df8d" />


### Deploying

```bash
npm run deploy
```

`scripts/deploy.sh` uploads the sources (filtered by `.gcloudignore`), builds the image with Cloud Build, deploys a new revision and prints `/api/health`, which also checks the database. The first run asks to create the Artifact Registry repository for source deploys.

## Backend

<img width="3168" height="2548" alt="image" src="https://github.com/user-attachments/assets/be835435-ce1f-4569-9fea-de5b525da37a" />




## Quelques métriques

| Métrique | Valeur |
| --- | --- |
| Temps moyen de chargement de la page web | 150ms |
| Temps moyen de réponse du chat | 1.4s - 1.8s |
| Coût IA moyen par prompt | 0.001 - 0.002 USD |
