# calendar-api

Small local HTTP service that reads your Google Calendar and exposes:

- `GET /status` — traffic-light availability (red / yellow / green)
- `GET /summary/weekly` — hours per category (Google event color) since Monday 00:00 local
- `GET /health` — liveness check (no auth)

Designed for a single user on the LAN (e.g. an ESP32 that drives a physical status light).

## Traffic-light rules

| Light     | Rule                                                               |
| --------- | ------------------------------------------------------------------ |
| 🔴 red    | Active event with other attendees (or organized by someone else)   |
| 🟡 yellow | Active event organized by you with no other attendees (focus time) |
| 🟢 green  | No active event                                                    |

An event is "active" when `now` is inside `[start, end)`, you have not declined it, and its visibility is not set to _Free_.

## Setup

### 1. Install

```bash
npm install
```

### 2. Create Google OAuth2 credentials

1. Open https://console.cloud.google.com/apis/credentials
2. Create (or pick) a project, then **Enable** the _Google Calendar API_
3. **Create Credentials → OAuth client ID → Desktop app**
4. Copy the **Client ID** and **Client Secret**
5. Under **OAuth consent screen**, add your Google account as a _Test user_ (external apps in testing mode)

### 3. Configure `.env`

```bash
cp .env.example .env
# fill in GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, pick a long random API_KEY
```

### 4. Obtain refresh token (one-time)

```bash
npm run authorize
```

- Open the printed URL in your browser
- Grant read-only calendar access
- The script prints `GOOGLE_REFRESH_TOKEN=...` — paste that line into `.env`

## Run

```bash
npm run dev         # tsx watch mode
# or
npm run build && npm start
```

Server listens on `HOST:PORT` (default `0.0.0.0:3000`).

## Usage

```bash
# Liveness (no auth)
curl http://localhost:3000/health

# Status
curl -H "X-API-Key: $API_KEY" http://localhost:3000/status

# Weekly summary
curl -H "X-API-Key: $API_KEY" http://localhost:3000/summary/weekly
```

### Example responses

```json
// GET /status (red)
{
  "status": "red",
  "now": "2026-04-05T19:30:00.000Z",
  "event": {
    "id": "abc123",
    "summary": "Team sync",
    "start": "2026-04-05T19:00:00.000Z",
    "end": "2026-04-05T20:00:00.000Z",
    "attendeeCount": 4,
    "colorId": "9"
  }
}
```

```json
// GET /summary/weekly
{
  "weekStart": "2026-03-30T03:00:00.000Z",
  "now": "2026-04-05T19:30:00.000Z",
  "timezone": "America/Argentina/Buenos_Aires",
  "totalMinutes": 1320,
  "totalHours": 22,
  "categories": [
    { "colorId": "1", "label": "engineering", "minutes": 720, "hours": 12 },
    { "colorId": "5", "label": "refinement", "minutes": 360, "hours": 6 },
    { "colorId": "9", "label": "external", "minutes": 240, "hours": 4 }
  ]
}
```

## ESP32 snippet

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* API_URL = "http://192.168.1.42:3000/status";
const char* API_KEY = "your-api-key-here";

void loop() {
  HTTPClient http;
  http.begin(API_URL);
  http.addHeader("X-API-Key", API_KEY);
  int code = http.GET();
  if (code == 200) {
    String body = http.getString();
    // parse { "status": "red" | "yellow" | "green" } and drive LEDs
  }
  http.end();
  delay(15000);
}
```

## Deploy

A deploy script is included for pushing updates to a remote host (e.g. an old MacBook on your LAN) via SSH + Docker Compose.

```bash
# First deploy — include .env so the server gets your secrets
./scripts/deploy.sh --host user@192.168.1.50 --env .env

# Subsequent deploys
./scripts/deploy.sh --host user@192.168.1.50
```

You can also set `DEPLOY_HOST` to skip the `--host` flag:

```bash
export DEPLOY_HOST=user@192.168.1.50
./scripts/deploy.sh
```

The script syncs the project via rsync, rebuilds the Docker image on the remote, and waits for `/health` to pass.

**Requirements on the remote:** Docker and Docker Compose.

Run `./scripts/deploy.sh --help` for all options.

## Environment variables

| Var                    | Required | Default   | Notes                                                                           |
| ---------------------- | -------- | --------- | ------------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`     | yes      | —         | From Google Cloud Console                                                       |
| `GOOGLE_CLIENT_SECRET` | yes      | —         | From Google Cloud Console                                                       |
| `GOOGLE_REFRESH_TOKEN` | yes      | —         | From `npm run authorize`                                                        |
| `API_KEY`              | yes      | —         | ≥16 chars, used in `X-API-Key` header                                           |
| `CALENDAR_ID`          | no       | `primary` | Calendar to read                                                                |
| `HOST`                 | no       | `0.0.0.0` | `0.0.0.0` exposes on LAN                                                        |
| `PORT`                 | no       | `3000`    |                                                                                 |
| `TIMEZONE`             | no       | system TZ | IANA name (e.g. `America/Argentina/Buenos_Aires`) used for Monday-start-of-week |
