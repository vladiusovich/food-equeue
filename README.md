# Food eQueue

Real-time food order queue system. Customers scan a QR code to track their order status; kitchen/counter staff manage the order queue from a staff-facing API.

## Tech Stack

| Layer | Technology |
|---|---|
| API | NestJS 10, TypeORM, PostgreSQL, Socket.io, Passport JWT |
| Web | SvelteKit 2 (Svelte 5 runes, `adapter-static` — client-rendered SPA), Tailwind CSS 4, Axios, socket.io-client |
| Monorepo | npm workspaces |
| Local/full-stack run | `docker-compose.yml` (postgres + api + web), `docker-compose.dev.yml` (dev override: hot reload + debugger) |

## Project Structure

```
food-equeue/
├── packages/
│   ├── api/     # NestJS backend (REST + WebSocket gateways), own Dockerfile
│   └── web/     # SvelteKit customer-facing client (static SPA), own Dockerfile + nginx.conf
├── docs/        # Architecture notes
├── docker-compose.yml       # postgres + api + web, for local/full-stack runs
├── docker-compose.dev.yml   # dev override: hot reload, API debugger (separate compose project)
├── docker-run.cmd           # Windows helper for the compose commands below
├── .env.example             # template for docker-compose variables
└── .vscode/launch.json      # "Docker: Attach to API" debug config
```

The API is organized into `modules/client` (customer-facing, JWT-protected), `modules/staff` (kitchen/counter operations), and `modules/core` (shared domain entities like branches).

## Getting Started

### Prerequisites

- Node.js 22+
- npm
- Docker (only if running the full stack via `docker compose`)

### Option A — run the full stack with Docker Compose (recommended for a quick start)

```bash
cp .env.example .env   # fill in real values (DB credentials, JWT secret, etc.)
docker compose up --build
```

This builds and starts three containers:

| Service | URL | Notes |
| --- | --- | --- |
| `web` | <http://localhost:5000> (bound to `127.0.0.1` only) | Static SPA served by nginx |
| `api` | <http://localhost:3000> (bound to `127.0.0.1` only) | NestJS, connects to the `postgres` service |
| `postgres` | localhost:5432 (bound to `127.0.0.1` only) | Data persisted in the `postgres_data` volume |

Notes:

- `PUBLIC_FOOD_SERVER_URL` / `PUBLIC_FOOD_SERVER_SOCKET_URL` are inlined into the web bundle at **build time** (SvelteKit `$env/static/public`). Changing them requires `docker compose build web`, not just a restart.
- Setting `IS_DEV=true` in `.env` runs the database seeder on API startup (sample branches/products/orders — see `packages/api/src/modules/core/seeder/seeder.service.ts`), useful for a fresh empty Postgres volume.

On Windows the same is available via `docker-run.cmd prod-build` / `prod` / `prod-down`.

### Option B — Docker dev stack with hot reload (recommended for day-to-day development)

Runs the same three services, but from source: edits on the host are picked up without rebuilding images, and the API exposes a Node debugger.

```bash
cp .env.example .env   # once; IS_DEV=true seeds sample data
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build -V   # first run / after deps change
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d              # everyday start
docker compose -f docker-compose.yml -f docker-compose.dev.yml down               # stop
```

On Windows use the helper instead (from PowerShell prefix with `.\`):

| Command | What it does |
| --- | --- |
| `docker-run.cmd dev-build` | Build dev images and start (first run, or after `package.json` / `Dockerfile` changes) |
| `docker-run.cmd dev` | Start without rebuilding |
| `docker-run.cmd dev-down` | Stop the dev stack |
| `docker-run.cmd logs-api dev` / `logs-web dev` | Follow logs (without `dev` — the prod stack) |
| `docker-run.cmd down` | Stop both dev and prod stacks |

| Service | URL | Notes |
| --- | --- | --- |
| `web` | <http://localhost:5173> | `vite dev` with HMR |
| `api` | <http://localhost:3000> | `nest start --watch`, restarts on change |
| API debugger | `localhost:9229` | Attach with VS Code → Run and Debug → **Docker: Attach to API** |
| `postgres` | localhost:5432 | Volume `food-equeue-dev_postgres_data` |

How it works / notes:

- Images are built from the `dev` stage of each Dockerfile (dependencies only, no build); sources are bind-mounted, `node_modules` lives in an anonymous volume so the container keeps its own Linux install. `dev-build` passes `-V` so a rebuilt image gets fresh `node_modules`.
- File watching uses polling (`packages/api/tsconfig.dev.json`, `CHOKIDAR_USEPOLLING` in `packages/web/vite.config.ts`) — Docker Desktop bind mounts on Windows don't forward file-change events.
- The dev stack is a separate compose project (`food-equeue-dev`) with its own database, so it never touches prod data. Both stacks publish ports 3000 and 5432 — stop one before starting the other.
- `PUBLIC_*` variables are read at runtime by `vite dev`, so in dev they don't require a rebuild. `CLIENT_APP_URL` defaults to `http://localhost:5173` (override with `DEV_CLIENT_APP_URL`), so QR codes point at the dev server.
- The debugger attaches after startup: breakpoints in `main.ts` or the seeder won't hit. It re-attaches automatically after each watch restart.
- Reset the dev database: `docker-run.cmd dev-down`, then `docker volume rm food-equeue-dev_postgres_data`.

### Option C — run packages natively (without Docker)

Install dependencies from the repo root (npm workspaces):

```bash
npm install
```

Configure environment:

- API: copy `packages/api/.example.env` to `packages/api/.env` and fill in the values (see table below). Requires a reachable Postgres instance — either point `DB_HOST`/`DB_PORT` at the `postgres` service from `docker compose up postgres`, or use your own.
- Web: create `packages/web/.env` with `PUBLIC_FOOD_SERVER_URL` (API URL) and `PUBLIC_FOOD_SERVER_SOCKET_URL` (API URL + `/customers`).

| Variable | Description |
|---|---|
| `PORT` | API port (default `3002`) |
| `IS_DEV` | Enables dev-mode behavior (also runs the DB seeder) |
| `IS_LOCAL_NETWORK_DEPLOY` | Serves the API for LAN access (kiosk/tablet use) |
| `CLIENT_APP_URL` | Public URL of the web client |
| `CLIENT_APP_LOCAL_NETWORK_URL` | LAN URL of the web client |
| `JWT_SECRET` | Secret for customer access tokens |
| `JWT_EXPIRES_IN` | Access token TTL (e.g. `3600s`) |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | PostgreSQL connection |

Run:

```bash
npm run dev        # runs API + web concurrently
npm run dev:api     # API only
npm run dev:web     # web only
```

The API starts on <http://localhost:3002> (or the LAN IP if `IS_LOCAL_NETWORK_DEPLOY=true`).

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start API and web together |
| `npm run format:check` / `format:fix` | Prettier across the whole repo |

Package-specific scripts (build, lint, test) live in `packages/api/package.json` and `packages/web/package.json`.

## API Overview

| Area | Endpoints |
|---|---|
| Staff — Orders | `GET/POST/PUT /staff/orders` |
| Staff — Products | `GET/POST/PUT/DELETE /staff/products` |
| Staff — QR Code | `GET /staff/orders/qr-code` |
| Branches | `GET /branches` |
| Client — Auth | `POST /customer/auth/identify` |
| Client — Customer | `POST /customer/order` (JWT) |
| Client — Orders | `GET /orders`, `GET /orders/customer` (JWT) |

A Postman collection covering all endpoints is available in the team workspace ("Food eQueue").

## Deployment

There is no CI/CD pipeline at the moment — deploy manually on the target host:

```bash
git pull
cp .env.example .env   # first time only; set real secrets and IS_DEV=false
docker compose up -d --build
```

`docker-compose.yml` tags the images `food-equeue/api:latest` / `food-equeue/web:latest` and builds the prod stage of each Dockerfile. Remember that `PUBLIC_FOOD_SERVER_URL` / `PUBLIC_FOOD_SERVER_SOCKET_URL` must point at the API's public address before building, since they're baked into the web bundle.

## Architecture Notes

See [`docs/ARCHITECTURE-ANALYSIS.md`](docs/ARCHITECTURE-ANALYSIS.md) for the current analysis of the client/staff split, database choice, and scaling plan.
