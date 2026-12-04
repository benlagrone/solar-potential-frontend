# Solar Buddy Frontend

Modern Vite/React frontend for the solar estimate flow.

## Canonical Repo

This repository is the canonical Solar Buddy frontend.
If a sibling `solar-potential-frontend` directory exists in the workspace, treat it as legacy and
ignore it for current frontend changes.

## Run

1. Install dependencies:

```bash
npm install
```

2. Point the app at the backend:

```bash
cp .env.example .env.local
```

3. Start the dev server:

```bash
npm run dev
```

The app expects the backend API at `VITE_API_BASE_URL`.
If `VITE_API_BASE_URL` is left unset, the app uses same-origin `/api`, and Vite proxies those
requests to `http://localhost:8000` during local development so the deployed path and local path
match.

## Demo Mode

Set `VITE_DEMO_MODE=true` in local development if you want the app to return mock solar data without a running backend.

## Analytics

Google Analytics is currently loaded from the hardcoded GA4 snippet in
`solar-buddy-frontend/index.html` using measurement ID `G-SZRJSTZBSV`.

## Container Deploy

This frontend now includes a production `Dockerfile` and nginx runtime config support. See [RUNBOOK.md](/Users/benjaminlagrone/Documents/projects/solar-potential/RUNBOOK.md) for the Contabo deployment path and domain-pointing steps.

## Roadmap Status

For the versioned shipped-status mirror that travels with this frontend repo, see
[docs/roadmap-status.md](/Users/benjaminlagrone/Documents/projects/solar-potential/solar-buddy-frontend/docs/roadmap-status.md).

## Feed Handling Implementation

This implementation adds support for handling missing feeds during data refresh operations:

### Files Created

- `src/components/FeedRefresh.jsx` - React component for feed refresh UI
- `src/services/feedService.js` - Service layer for feed handling logic
- `src/services/feedService.test.js` - Tests for feed service functionality

### Features Implemented

1. **Missing Feed Detection**: Checks for availability of feeds before attempting to refresh
2. **Graceful Error Handling**: Displays appropriate error messages when feeds are missing or unavailable
3. **User Experience**: Shows loading states and last updated timestamps
4. **Persistence**: Uses localStorage to maintain feed data between sessions
5. **Error Recovery**: Handles network errors and invalid data scenarios
