# Food eQueue — Architecture Analysis: Client vs Staff

Date: 2026-07-16
Context (at the time): the customer queue client app already exists; a staff client app and staff API are in progress. Expected scale — dozens of branches, dozens of orders per branch.

> **Status as of 2026-12-21.** The sections below are the original analysis from 2026-07-16 and are kept as written; this block and "Current state" reflect the repo today.
>
> | # | Action item | Status |
> |---|---|---|
> | 1 | Guards on staff endpoints | ✅ Done (2026-12-21) — every `/staff/*` route and the `/admin` handshake need a staff session |
> | 2 | Dedicated staff auth boundary | ✅ Done (2026-12-21) — login/password, opaque session cookie (not JWT), roles → permissions + branch scope; see `packages/api/src/modules/staff/auth` |
> | 3 | SQLite → PostgreSQL | ✅ Done (2026-07-22) — `synchronize: true` without migrations on purpose while there is no production (the DB is disposable); add migrations before the first real deploy |
> | 4 | Populate shared types | ❌ Open — there is no `packages/shared`; types are duplicated in `packages/api/src/shared` and `packages/web/src/lib/types` |
> | 5 | Staff client app | ❌ Not started — the repo has only `packages/api` and `packages/web` |

## Current state of the project

- **Monorepo (npm workspaces)**: `packages/api` (NestJS 10 + TypeORM + Socket.io) and `packages/web` (SvelteKit 2 / Svelte 5, static SPA). No staff client yet.
- The API is logically split into `modules/customer`, `modules/staff`, the domain modules `modules/orders` / `modules/branches`, and `src/shared` — a solid foundation for further separation (folder rules: `packages/api/README.md` → Structure).
- **Database — PostgreSQL 16** in the root `docker-compose.yml`. Schema is managed by TypeORM `synchronize: true` (no migrations): fine while there is no production and the database is disposable, to be replaced by migrations before the first real deploy.
- **Deployment** — manual `docker compose up -d --build` on the target host; there is currently no CI/CD pipeline. A separate dev stack (`docker-compose.dev.yml`) provides hot reload and an API debugger.
- **Customer auth (reworked 2026-12-21)**: the receipt QR links to the API (`/api/r/<claim token>`), which sets an HttpOnly session cookie and redirects into the web app; customer HTTP routes and the `/customers` socket identify the order from that cookie only (the server assigns socket rooms). The web app reaches the API through its own origin (nginx / vite proxy `/api`, `/socket.io`), so `/customers` needs no CORS. This replaced a hash → JWT exchange in the SPA where the token didn't identify the order, any token opened any order (`GET /orders/customer?id=`) and clients chose their own socket room.
- **Staff auth (closed 2026-12-21)**: staff log in with login/password (`POST /staff/auth/login`) and get an HttpOnly `eq_staff_session` cookie (random token, sha256 in `staff_session`). Every staff controller carries `@StaffAuth(<permission>)`; an e2e test walks the router and fails on any unguarded `/staff` route. Roles (`admin` global; `manager`, `staff` per branch) map to permissions and a branch scope in one file (`roles.ts`); branch-scoped users only see their branch's orders and accounts. The `/admin` gateway checks the cookie at handshake, assigns rooms itself (admins may pick a branch) and has no CORS. Not done yet: login rate limiting, an audit log.

## 1. Should the staff API and client API be separated?

**Separate at the logic/security level — yes, right now. Separate at the physical deployment level (two services) — not yet.**

What's already been done (`modules/customer` vs `modules/staff`) is the right first step, but it's not enough. Still needed:

- **A dedicated auth boundary for staff**: its own guards and credentials, most likely username/password + roles (cashier/cook/manager/branch owner) rather than the receipt-session flow used for customers. Don't reuse the customer session (`modules/customer/session`) for staff, even partially. *(Done 2026-12-21, see above.)*
- **Dedicated route prefixes** — `/staff/*` already exists de facto, and since 2026-12 the web app reaches the API under `/api/*` through its reverse proxy; it's worth formalizing `/api/client/*` and `/api/staff/*` so traffic can be filtered/rate-limited by prefix later without refactoring.
- **Dedicated rate-limit/CORS policies** — CORS is gone everywhere (HTTP and both gateways; browsers come through the same-origin proxy). Rate limiting, starting with `POST /staff/auth/login`, is still missing.

Splitting into two fully independent services only pays off once there's a concrete reason: different load profiles requiring independent scaling, different teams releasing independently, or a need for independent availability (staff API staying up even if the client API goes down, or vice versa). At "dozens of branches, dozens of orders per branch," that scale isn't there yet — two processes instead of one would mean double the operational overhead (two deployments, two configs, inter-service auth, duplicated access to shared order tables) without real benefit.

A modular monolith with clear internal boundaries — which is effectively what already exists — is the right choice at this stage. It also provides a low-cost path to extracting a staff service later if it's ever needed, since the module boundaries are already in place.

## 2. Which database fits best?

**Migrate to PostgreSQL.** SQLite is fine for a single local prototype, but at the stated scale (dozens of branches × dozens of orders, concurrent writes from cashiers/cooks alongside reads from the customer gateway) it will start to get in the way:

- SQLite allows a single writer at a time (file locking); concurrent order-status updates from staff plus reads from the customer gateway will become a bottleneck.
- No built-in replication/backup story, no managed offerings.
- Doesn't play well with horizontally scaling the API (multiple Node instances can't sensibly share one SQLite file).

Since TypeORM is already in use, migrating to Postgres is mostly mechanical (swap the driver, add migrations) rather than a rewrite of domain logic. The data is relational (orders, branches, products, customers with explicit relations), which favors Postgres over a document store (Mongo and similar would offer no benefit here, only a loss of integrity via FKs/transactions).

Not needed: NoSQL, sharded/distributed databases (CockroachDB, etc.) — that's a solution for a scale that's still far off, and not worth the operational complexity.

Hosting: either self-hosted Postgres in the same compose setup (the option that was chosen) or a managed option (Neon/Supabase/DO Managed Postgres) — managed removes the backup burden given the small team size.

## 3. Which platform should the staff client app be built on?

**A SvelteKit PWA — the same stack as the existing client app** — rather than a native app (React Native/Flutter) or Electron.

Reasoning:
- The Socket.io client, UI kit (`lib/components/ui`), store patterns (Svelte 5 runes), and stack familiarity already exist on the team — a second SvelteKit app adds almost no cognitive overhead.
- Based on the description, the staff app is a screen on a tablet/kiosk in the kitchen/register area: it doesn't need native phone APIs (background push, camera as a core feature, etc.) — a browser is enough. A PWA provides offline caching and "add to home screen" without an App Store/Play Store release cycle — for an internal tool this is significantly easier to maintain and update (ship once, every branch gets it immediately).
- A native app is only justified if a hard requirement emerges: receipt printer/barcode scanner SDK integration, kiosk-lock mode, reliable push while the screen is inactive. None of that is in the requirements yet, so it's not worth paying the native development cost upfront.

Structurally, in the monorepo: either a separate package `packages/staff-web` (a second SvelteKit app) or a route group inside the existing `packages/web`. Given that client and staff have fundamentally different auth models and likely different UX/layout, **a separate package is cleaner** than mixing two different role models under one layout in a single app. Either way, shared types/DTOs must go into a shared package (`packages/shared`, not created yet), and adding a third client will triple the type duplication for order/status models if that isn't fixed first.

## Scaling under "dozens of branches × dozens of orders"

That order of magnitude is hundreds to low thousands of orders per day, and perhaps hundreds of concurrent socket connections at peak. A single Node instance + Postgres handles this comfortably — no microservices or queues needed. The one thing worth keeping in mind early: if more than one API instance behind a load balancer is ever needed (for availability, not for load), Socket.io across multiple instances without a Redis adapter will silently drop events between instances. That's not a problem today (single instance), but it's the first thing to add when scaling the API out — cheaper to know this now than to debug a "notification never arrived" bug in production across 30 branches.

## Action plan, in order

Open work items are tracked in [`ROADMAP.md`](ROADMAP.md).

1. ~~Close the guard gap on staff endpoints — this is a security blocker, not an architecture decision.~~ **Done (2026-12-21).**
2. ~~Introduce a dedicated auth boundary for staff (roles, JWT audience).~~ **Done (2026-12-21)** — session cookie instead of JWT.
3. ~~Migrate SQLite → Postgres while the data volume is still small — cheap now, only gets more expensive later.~~ **Done (2026-07-22).**
4. Create and populate `packages/shared` before starting the third app.
5. Build the staff client as a separate SvelteKit PWA package in the same monorepo.
