# Food eQueue

Real-time food order queue system. Customers scan a QR code to track their order status; kitchen/counter staff manage the order queue from a staff-facing API.

## Tech Stack

| Layer | Technology |
|---|---|
| API | NestJS 10, TypeORM, PostgreSQL 16, Socket.io, `@nestjs/event-emitter`, `@nestjs/schedule`, winston, qrcode, Joi (env validation) |
| Web | SvelteKit 2 (Svelte 5 runes, `adapter-static` — client-rendered SPA), Tailwind CSS 4, Skeleton UI, Lucide icons, Axios + `axios-cache-interceptor`, socket.io-client |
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

The API is organized into `modules/client` (customer-facing, protected by the receipt session cookie), `modules/staff` (kitchen/counter operations), `modules/core` (branches, order execution-time calculator, dev seeder) and `modules/shared` (TypeORM entities, domain events). See [`packages/api/README.md`](packages/api/README.md) and [`packages/web/README.md`](packages/web/README.md) for per-package details.

> ⚠️ **Security status:** customer endpoints and the `/customers` socket are protected by the receipt session cookie (see [Customer flow](#customer-flow-receipt-qr)), but the `/staff/*` endpoints and the `/admin` WebSocket namespace have **no authentication**, and `/admin` allows CORS from any origin. Don't expose the API publicly until staff auth is in place (see [`docs/ARCHITECTURE-ANALYSIS.md`](docs/ARCHITECTURE-ANALYSIS.md)). Also, TypeORM runs with `synchronize: true` and there are no migrations — schema changes are applied automatically on startup and can drop data.

## Getting Started

### Prerequisites

- Node.js 22+
- npm
- Docker (only if running the full stack via `docker compose`)

### Option A — run the full stack with Docker Compose (recommended for a quick start)

```bash
cp .env.example .env   # fill in real values (DB credentials, app URL, etc.)
docker compose up --build
```

This builds and starts three containers:

| Service | URL | Notes |
| --- | --- | --- |
| `web` | <http://localhost:5000> (bound to `127.0.0.1` only) | Static SPA served by nginx, which also proxies `/api` and `/socket.io` to the API |
| `api` | <http://localhost:3000> (bound to `127.0.0.1` only) | NestJS, connects to the `postgres` service |
| `postgres` | localhost:5432 (bound to `127.0.0.1` only) | Data persisted in the `postgres_data` volume |

Notes:

- The web app has no build-time config: it calls the API through its own origin (`/api`, `/socket.io`), which is what lets the receipt session cookie work. Customers should only ever use the web URL; the API port is published for staff tools and debugging.
- `SEED_DEMO_DATA=true` in `.env` runs the database seeder on API startup (demo branches/products/orders — see `packages/api/src/modules/core/seeder/seeder.service.ts`). It upserts rows with fixed ids, so use it only on an empty or throwaway database; keep it `false` for real data.

On Windows the same is available via `docker-run.cmd prod-build` / `prod` / `prod-down`.

### Option B — Docker dev stack with hot reload (recommended for day-to-day development)

Runs the same three services, but from source: edits on the host are picked up without rebuilding images, and the API exposes a Node debugger.

```bash
cp .env.example .env   # once (the dev stack always seeds demo data into its own database)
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
| `web` | <http://localhost:5000> | `vite dev` with HMR (container port 5173, published on 5000 like the prod stack) |
| `api` | <http://localhost:3000> | `nest start --watch`, restarts on change |
| API debugger | `localhost:9229` | Attach with VS Code → Run and Debug → **Docker: Attach to API** |
| `postgres` | localhost:5432 | Volume `food-equeue-dev_postgres_data` |

How it works / notes:

- Images are built from the `dev` stage of each Dockerfile (dependencies only, no build); sources are bind-mounted, `node_modules` lives in an anonymous volume so the container keeps its own Linux install. `dev-build` passes `-V` so a rebuilt image gets fresh `node_modules`.
- File watching uses polling (`packages/api/tsconfig.dev.json`, `CHOKIDAR_USEPOLLING` in `packages/web/vite.config.ts`) — Docker Desktop bind mounts on Windows don't forward file-change events.
- The dev stack is a separate compose project (`food-equeue-dev`) with its own database, so it never touches prod data. Both stacks publish ports 3000, 5000 and 5432 — stop one before starting the other.
- `vite dev` proxies `/api` and `/socket.io` to the `api` container (`API_PROXY_TARGET`). The web app is on port 5000 in both stacks, so one `CUSTOMER_APP_URL` in `.env` serves both. The dev API always seeds demo data (`SEED_DEMO_DATA` is forced to `true`) and logs receipt links for the seeded orders.
- The debugger attaches after startup: breakpoints in `main.ts` or the seeder won't hit. It re-attaches automatically after each watch restart.
- Reset the dev database: `docker-run.cmd dev-down`, then `docker volume rm food-equeue-dev_postgres_data`.

### Option C — run packages natively (without Docker)

Install dependencies from the repo root (npm workspaces):

```bash
npm install
```

Configure environment:

- API: copy `packages/api/.example.env` to `packages/api/.env` (see table below). It needs a reachable Postgres — the simplest is the compose one: `docker compose up -d postgres` (credentials from the root `.env`, which the example's `DB_*` values already match).
- Web: nothing to configure. `vite dev` proxies `/api` and `/socket.io` to `http://localhost:3000` (override with the `API_PROXY_TARGET` env var).

| Variable | Description |
|---|---|
| `PORT` | API port (default `3000`) |
| `SEED_DEMO_DATA` | `true` upserts demo branches/products/orders (fixed ids) on startup — throwaway databases only (default `false`) |
| `CUSTOMER_APP_URL` | Public base URL where customers open the web app, no path (`http://localhost:5173` for a native run, `http://localhost:5000` for the Docker stacks). Receipt QR codes link to `<url>/api/r/<token>`, so the web server must proxy `/api` to the API; an `https://` URL makes the session cookie `Secure` |
| `CUSTOMER_SESSION_GRACE_HOURS` | Optional (default `3`): how long a delivered/cancelled order stays visible to the customer |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | PostgreSQL connection |

Run:

```bash
npm run dev        # runs API + web concurrently
npm run dev:api     # API only
npm run dev:web     # web only
```

The API starts on <http://localhost:3000>, the web dev server on <http://localhost:5173>.

### Testing the customer flow without a phone

The receipt QR is just a link (`<CUSTOMER_APP_URL>/api/r/<token>`), so the whole flow works in a desktop browser:

1. Get a receipt link: with demo data (`SEED_DEMO_DATA=true`, always on in the Docker dev stack) the API logs links for the seeded orders (`dev-order-1..3`) on startup, and `POST /staff/orders` returns `receiptUrl` for a new order.
2. Open it in the browser. The API sets the session cookie and redirects to `/order`, exactly as after a scan. Redirects are relative, so this works on whatever host you opened the app with (localhost or LAN IP).
3. Several customers at once: every incognito window / browser profile has its own cookie jar, i.e. its own customer. Move orders along with `PUT /staff/orders` and watch the windows update.
4. Mobile layout: Chrome DevTools device mode (Ctrl+Shift+M). Notifications work on desktop too; vibration needs a real phone.

**Phone on the same network** — run natively (the Docker stacks publish ports on `127.0.0.1` only), set `CUSTOMER_APP_URL=http://<your-lan-ip>:5173` in `packages/api/.env` and restart the API.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start API and web together |
| `npm run format:check` / `format:fix` | Prettier across the whole repo |

Package-specific scripts (build, lint, test) live in `packages/api/package.json` and `packages/web/package.json`.

## API Overview

| Area | Endpoints |
|---|---|
| Staff — Orders | `GET/POST/PUT /staff/orders` (`POST` returns `receiptUrl` for the receipt QR) |
| Staff — Products | `GET/POST/PUT/DELETE /staff/products` |
| Staff — QR Code | `GET /staff/orders/qr-code?orderId=` — reissues the receipt token (the old QR stops working) |
| Branches | `GET /branches?id=<id>` |
| Client — Receipt | `GET /r/:token` — receipt QR target: sets the session cookie, `302` to `/order` (or `/scan-error`) |
| Client — Session | `DELETE /customer/session` — forget the receipt |
| Client — Customer | `GET /customer/order` (session) |
| Client — Orders | `GET /orders` (session) |

#### Customer flow (receipt QR)

1. `POST /staff/orders` creates the order with a random claim token; only its sha256 is stored. The response's `receiptUrl` (`<CUSTOMER_APP_URL>/api/r/<token>`) is printed on the receipt as a QR code.
2. The customer scans it. `GET /r/:token` finds the order, sets the `eq_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` when `CUSTOMER_APP_URL` is https) and redirects to `/order` (relative: the browser stays on the host it came from). Unknown or expired receipts redirect to `/scan-error?reason=not_found|expired`.
3. The web app calls `GET /customer/order` and opens the `/customers` socket; both identify the order from the cookie only (`401` / `connect_error: unauthorized` without a valid one).
4. The link is reusable. A delivered/cancelled order stays accessible for `CUSTOMER_SESSION_GRACE_HOURS`, then the receipt and the cookie stop working.

The cookie only reaches the API if the browser sees one origin, so the web server proxies `/api/*` (path prefix stripped) and `/socket.io/*` to the API.

### WebSockets (Socket.io)

| Namespace | Client → server | Server → client | Notes |
|---|---|---|---|
| `/customers` | — (the server joins room `branch:<id>` from the session cookie at handshake) | `customer.orders.updated` | Used by the web app; no session → `connect_error` `unauthorized` |
| `/admin` | `staff.user.join` `{ branchId }` — joins room `branch:<id>` | `staff.orders.updated` | For the future staff app; ⚠️ no auth |

Events are triggered by order created/updated domain events (`@nestjs/event-emitter`).

A Postman collection covering all REST endpoints is in [`docs/postman/food-equeue.postman_collection.json`](docs/postman/food-equeue.postman_collection.json) (Postman → Import). Run folder *1. Receipt flow* in the Collection Runner first: it creates an order, scans its receipt and walks it to "delivered", saving `orderId` / `claimToken` for the other requests. `{{baseUrl}}` defaults to `http://localhost:5000/api` (Docker stacks); use `http://localhost:5173/api` for a native run. The older collection in the team workspace ("Food eQueue") predates the receipt-session change and is out of date.

## Deployment

There is no CI/CD pipeline at the moment — deploy manually on the target host:

```bash
git pull
cp .env.example .env   # first time only; set real secrets, keep SEED_DEMO_DATA=false
docker compose up -d --build
```

`docker-compose.yml` tags the images `food-equeue/api:latest` / `food-equeue/web:latest` and builds the prod stage of each Dockerfile. Set `CUSTOMER_APP_URL` to the public URL of the web app (receipt QR codes use it). If TLS is terminated in front of the stack, use the `https://` URL so the session cookie gets the `Secure` flag. Customers only need the web URL (nginx proxies the API); the API port doesn't have to be public.

### Upgrading to the receipt-session flow (December 2026)

When deploying a version from before this change:

- **`.env`**: rename `CLIENT_APP_URL` → `CUSTOMER_APP_URL` and drop the `/authorize` suffix (the API refuses to start with it); rename `IS_DEV` → `SEED_DEMO_DATA` (keep it `false` on real data). Remove `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_APP_LOCAL_NETWORK_URL`, `IS_LOCAL_NETWORK_DEPLOY`, `PUBLIC_FOOD_SERVER_URL`, `PUBLIC_FOOD_SERVER_SOCKET_URL` — they are no longer read.
- **Database**: on the first start TypeORM (`synchronize: true`) drops the `order.hash` column and adds `claimTokenHash`. QR codes printed before the upgrade stop working; reissue them with `GET /staff/orders/qr-code?orderId=` if needed.
- **Images**: rebuild both (`docker compose up -d --build`): the web image now contains the nginx proxy config, the API image lost the JWT/bcrypt dependencies.

## Architecture Notes

See [`docs/ARCHITECTURE-ANALYSIS.md`](docs/ARCHITECTURE-ANALYSIS.md) for the current analysis of the client/staff split, database choice, and scaling plan.
