#!/usr/bin/env bash
# Builds the Docker image with Cloud Build and deploys it to Cloud Run: one service serves the API
# and the web app. The one-time setup (APIs, secrets, service account) is in the README.
set -euo pipefail

PROJECT="${PROJECT:-newable-case-study}"
REGION="${REGION:-europe-west9}" # Paris; the Neon database is in Frankfurt (~10 ms away)
SERVICE="${SERVICE:-weather-chat}"
RUNTIME_SERVICE_ACCOUNT="weather-chat-run@${PROJECT}.iam.gserviceaccount.com"
NEBIUS_BASE_URL="https://api.tokenfactory.nebius.com/v1/"

cd "$(dirname "$0")/.."

# --min-instances 0: scales to zero when idle, so the first request after a pause waits for a cold
#   start (about 2-3 s, more if the Neon compute is suspended too). --cpu-boost shortens it.
# --no-cpu-throttling: an answer keeps being generated and saved after the browser disconnects,
#   which needs CPU outside of requests. Billing is then per instance lifetime (an idle instance
#   lingers up to ~15 min) instead of per request.
gcloud run deploy "$SERVICE" \
  --project "$PROJECT" \
  --region "$REGION" \
  --source . \
  --service-account "$RUNTIME_SERVICE_ACCOUNT" \
  --allow-unauthenticated \
  --min-instances 0 \
  --max-instances 3 \
  --cpu 1 \
  --memory 512Mi \
  --cpu-boost \
  --no-cpu-throttling \
  --set-env-vars "NEBIUS_BASE_URL=${NEBIUS_BASE_URL}" \
  --set-secrets "DATABASE_URL=DATABASE_URL:latest,NEBIUS_API_KEY=NEBIUS_API_KEY:latest,NEBIUS_MODEL=NEBIUS_MODEL:latest"

URL="$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)')"
echo "Deployed: ${URL}"
echo "Health:   $(curl -fsS "${URL}/api/health")"
