# syntax=docker/dockerfile:1

# One image serves both the API and the built React app (same origin, one Cloud Run service).

FROM node:22-slim AS base
WORKDIR /app

# Workspace manifests only, so dependency layers stay cached when source code changes.
FROM base AS manifests
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

FROM manifests AS build
RUN npm ci
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/server apps/server
COPY apps/web apps/web
RUN npm run build

# Runtime dependencies of the server only (no React, Vite, TypeScript…).
FROM manifests AS prod-deps
RUN npm ci --omit=dev --workspace=@app/server

FROM base AS runtime
ENV NODE_ENV=production
ENV PORT=8080
COPY --from=prod-deps /app ./
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/server/dist apps/server/dist
COPY --from=build /app/apps/server/drizzle apps/server/drizzle
COPY --from=build /app/apps/web/dist apps/web/dist
USER node
EXPOSE 8080
CMD ["node", "apps/server/dist/index.js"]
