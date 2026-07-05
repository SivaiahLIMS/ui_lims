
### Frontend `DEPLOYMENT.md`

Include:

```text
Local Setup
- .env.local
- npm install
- npm run dev
- API base URL

Production Deployment
- Vite build
- Cloud Build
- Cloud Run deploy
- Environment variables
- Rollback

# Frontend Deployment Guide

## Local Run

```bash
npm install
npm run dev

VITE_API_BASE_URL=http://localhost:8080/api/v1

npm run build

gcloud builds submit --tag gcr.io/<PROJECT_ID>/lims-frontend

gcloud run deploy lims-frontend \
  --image gcr.io/<PROJECT_ID>/lims-frontend:latest \
  --region asia-south1 \
  --platform managed \
  --port 8080 \
  --allow-unauthenticated