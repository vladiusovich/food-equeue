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
├── docs/        # Architecture notes, roadmap, Postman collection
├── docker-compose.yml       # postgres + api + web, for local/full-stack runs
├── docker-compose.dev.yml   # dev override: hot reload, API debugger (separate compose project)
├── docker-run.cmd           # Windows helper for the compose commands below
├── .env.example             # template for docker-compose variables
└── .vscode/launch.json      # "Docker: Attach to API" debug config
```

The API is organized into `modules/customer` (customer-facing, protected by the receipt session cookie), `modules/staff` (kitchen/counter operations, staff login), the domain modules `modules/orders` (branch queue, execution time) and `modules/branches`, `modules/dev/seeder` (demo data) and `src/shared` (TypeORM entities, domain events). See [`packages/api/README.md`](packages/api/README.md) and [`packages/web/README.md`](packages/web/README.md) for per-package details.

**Auth in short:** customers are identified by the receipt they scanned (session cookie, see [Customer flow](#customer-flow-receipt-qr)); staff log in with a login and password (see [Staff auth](#staff-auth)).

**Database:** there is no production yet and the database is disposable. TypeORM runs with `synchronize: true` and there are no migrations: after changing entities, reset the dev database (see Option B) and let it re-seed. Add migrations before the first real deploy.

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
- `SEED_DEMO_DATA=true` in `.env` runs the database seeder on API startup (demo branches/products/orders and the demo staff accounts — see `packages/api/src/modules/dev/seeder/services/seeder.service.ts`). It upserts rows with fixed ids and creates an `admin` with a publicly known password, so use it only on a throwaway database that isn't reachable from outside.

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
- `vite dev` proxies `/api` and `/socket.io` to the `api` container (`API_PROXY_TARGET`). The web app is on port 5000 in both stacks, so one `CUSTOMER_APP_URL` in `.env` serves both. The dev API always seeds demo data (`SEED_DEMO_DATA` is forced to `true`) and logs receipt links for the seeded orders and the demo staff logins.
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
| `SEED_DEMO_DATA` | `true` upserts demo branches/products/orders (fixed ids) and demo staff accounts (password `dev-password`) on startup — throwaway databases only (default `false`) |
| `CUSTOMER_APP_URL` | Public base URL where customers open the web app, no path (`http://localhost:5173` for a native run, `http://localhost:5000` for the Docker stacks). Receipt QR codes link to `<url>/api/r/<token>`, so the web server must proxy `/api` to the API; an `https://` URL makes the session cookie `Secure` |
| `CUSTOMER_SESSION_GRACE_HOURS` | Optional (default `3`): how long a delivered/cancelled order stays visible to the customer |
| `STAFF_SESSION_TTL_HOURS` | Optional (default `12`): how long a staff login lasts before logging in again |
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

1. Get a receipt link: with demo data (`SEED_DEMO_DATA=true`, always on in the Docker dev stack) the API logs links for the seeded orders (`dev-order-1..3`) on startup, and `POST /staff/orders` (logged in as staff, e.g. `staff1`) returns `receiptUrl` for a new order.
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
| Staff — Auth | `POST /staff/auth/login` (sets the session cookie), `POST /staff/auth/logout`, `GET /staff/auth/me`, `POST /staff/auth/password` (own password) |
| Staff — Users | `GET /staff/users`, `POST /staff/users`, `PATCH /staff/users/:id` (rename, role, move to another branch, reset password, (de)activate) |
| Staff — Orders | `GET/POST/PUT /staff/orders` — own branch only for branch roles (`POST` returns `receiptUrl` for the receipt QR) |
| Staff — Products | `GET/POST/PUT/DELETE /staff/products` — changes are admin-only |
| Staff — QR Code | `POST /staff/orders/qr-code?orderId=` — reissues the receipt token (the old QR stops working), returns `{ url, qrCode }` |
| Customer — Receipt | `GET /r/:token` — receipt QR target: sets the session cookie, `302` to `/order` (or `/scan-error`) |
| Customer — Session | `DELETE /customer/session` — forget the receipt |
| Customer — Order | `GET /customer/order` (session) |
| Customer — Queue | `GET /orders` (session) — order numbers of the customer's branch only |
| Customer — Branch | `GET /branches[?id=<id>]` (session) — the scanned order's branch; another `id` → `404` |

#### Customer flow (receipt QR)

1. `POST /staff/orders` creates the order with a random claim token; only its sha256 is stored. The response's `receiptUrl` (`<CUSTOMER_APP_URL>/api/r/<token>`) is printed on the receipt as a QR code.
2. The customer scans it. `GET /r/:token` finds the order, sets the `eq_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` when `CUSTOMER_APP_URL` is https) and redirects to `/order` (relative: the browser stays on the host it came from). Unknown or expired receipts redirect to `/scan-error?reason=not_found|expired`.
3. The web app calls `GET /customer/order` and opens the `/customers` socket; both identify the order from the cookie only (`401` / `connect_error: unauthorized` without a valid one).
4. The link is reusable. A delivered/cancelled order stays accessible for `CUSTOMER_SESSION_GRACE_HOURS`, then the receipt and the cookie stop working.

The cookie only reaches the API if the browser sees one origin, so the web server proxies `/api/*` (path prefix stripped) and `/socket.io/*` to the API.

#### Staff auth

Staff log in with a login and password. `POST /staff/auth/login` sets the `eq_staff_session` cookie (`HttpOnly`, `SameSite=Strict`, `Secure` on https). It holds a random token whose sha256 is stored in `staff_session`, so logging out, deactivating an account or resetting its password ends sessions at once. Every `/staff/*` route except login needs the cookie: `401` without a valid session, `403` without the permission. The staff app must reach the API through a same-origin proxy, like the customer app (there is no CORS).

| Role | Scope | Can |
|---|---|---|
| `admin` | every branch | everything: products, any branch's orders, any account (appoints managers, moves people between branches) |
| `manager` | own branch | the branch's orders; the branch's `staff` accounts (hire, rename, reset password, deactivate) |
| `staff` | own branch | the branch's orders (create, change status, reissue the receipt QR); read products |

- **Roles are data in one file**: [`modules/staff/auth/access/roles.ts`](packages/api/src/modules/staff/auth/access/roles.ts) maps each role to permissions, a scope and the roles it may assign; code only checks permissions. A new role (say `cook`) is one entry there; the DB stores the role as a string.
- **Branch**: branch-scoped users have exactly one `branchId`; everything they read or create is limited to it. Moving someone is `PATCH /staff/users/:id` `{ "branchId": 2 }` (admin): it applies to their next request without logging in again, and their sockets reconnect into the new branch.
- **Who manages whom**: you only manage accounts whose role you could assign, so managers can't touch other managers or admins. Nobody changes their own role, status or password through `/staff/users` (own password: `POST /staff/auth/password`, which needs the current one).
- **First admin**: the dev seeder creates `admin` / `manager1` / `staff1` (branch 1) / `staff2` (branch 2), all with password `dev-password`. On any other database use the CLI, which creates an admin or makes an existing account an admin with a new password (also for recovery):

  ```bash
  docker compose exec -it api node dist/cli/create-admin.js <login> [display name]   # prod stack
  npm run cli:create-admin -w @food-equeue/api -- <login> [display name]            # native, from sources
  ```

  It asks for the password, or reads `STAFF_ADMIN_PASSWORD` when there is no terminal.

### WebSockets (Socket.io)

| Namespace | Client → server | Server → client | Notes |
|---|---|---|---|
| `/customers` | — (the server joins room `branch:<id>` from the session cookie at handshake) | `customer.orders.updated` | Used by the web app; no session → `connect_error` `unauthorized` |
| `/admin` | `staff.user.join` `{ branchId }` — admins only: also watch that branch | `staff.orders.updated` (that branch's orders) | For the future staff app. The server checks the staff cookie at handshake (`connect_error` `unauthorized` / `forbidden`) and joins the user's branch room itself; sockets are dropped when the user's access changes |

Events are triggered by order created/updated domain events (`@nestjs/event-emitter`).

A Postman collection covering all REST endpoints is in [`docs/postman/food-equeue.postman_collection.json`](docs/postman/food-equeue.postman_collection.json) (Postman → Import). Run folder *0. Staff auth* first (logs in the demo cashier and admin), then *1. Receipt flow*: it creates an order, scans its receipt and walks it to "delivered", saving `orderId` / `claimToken` for the other requests. The whole collection runs green against the dev stack. `{{baseUrl}}` defaults to `http://localhost:5000/api` (Docker stacks); use `http://localhost:5173/api` for a native run. The older collection in the team workspace ("Food eQueue") predates the receipt-session change and is out of date.

## Deployment

There is no CI/CD pipeline at the moment — deploy manually on the target host:

```bash
git pull
cp .env.example .env   # first time only; set real secrets, keep SEED_DEMO_DATA=false
docker compose up -d --build
docker compose exec -it api node dist/cli/create-admin.js <login>   # first time only: the first admin
```

`docker-compose.yml` tags the images `food-equeue/api:latest` / `food-equeue/web:latest` and builds the prod stage of each Dockerfile. Set `CUSTOMER_APP_URL` to the public URL of the web app (receipt QR codes use it). If TLS is terminated in front of the stack, use the `https://` URL so the session cookie gets the `Secure` flag. Customers only need the web URL (nginx proxies the API); the API port doesn't have to be public.

There is no production deployment yet, so there are no upgrade steps: the schema follows the entities (`synchronize: true`) and the database is meant to be thrown away. Before the first real deploy: switch to migrations, and keep the API port private (staff and customers both go through the web origin).

## Architecture Notes

See [`docs/ARCHITECTURE-ANALYSIS.md`](docs/ARCHITECTURE-ANALYSIS.md) for the current analysis of the client/staff split, database choice, and scaling plan, and [`docs/ROADMAP.md`](docs/ROADMAP.md) for what is left to do (security hardening, test gaps, known bugs, the staff app).
