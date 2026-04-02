# Riot Backend

Local backend for the Overwolf tracker data center.

## What It Supports

- Riot RSO login flow for production-ready setups.
- Developer fallback lookup by Riot ID using `RIOT_API_KEY`.
- Demo mode for testing the overlay without Riot credentials.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Fill `RIOT_API_KEY` to enable Riot ID lookups.
3. Fill `RIOT_CLIENT_ID`, `RIOT_CLIENT_SECRET`, and `RIOT_REDIRECT_URI` only if you have Riot RSO access.

## Run

```bash
npm run build
npm start
```

The backend listens on `http://127.0.0.1:8787` by default.

## Endpoints

- `POST /api/riot/login/start`
- `GET /api/riot/login/status?sessionId=...`
- `GET /api/riot/me`
- `POST /api/riot/logout`
- `POST /api/riot/dev/lookup-by-riot-id`
- `POST /api/riot/search-player`

The Overwolf tracker UI defaults to `http://127.0.0.1:8787`, so no extra frontend config is required for local use.
