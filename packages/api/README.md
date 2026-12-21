# @food-equeue/api

NestJS backend for Food eQueue: REST API for customers and staff, Socket.io gateways for real-time order status, PostgreSQL via TypeORM.

How to run the whole stack (Docker or natively) and all env variables: see the [root README](../../README.md).

## Structure

```
src/
├── main.ts                  # bootstrap; runs the seeder when SEED_DEMO_DATA=true
├── app.module.ts
├── architecture.spec.ts     # checks the folder rule below
├── cli/create-admin.ts      # creates the first admin / recovers admin access (see root README → Staff auth)
├── config/                  # env validation (Joi), CUSTOMER_APP_URL helpers
├── infrastructure/          # database/ (TypeORM), logger/ (winston)
├── shared/                  # not a Nest module: entities, events, types, JoiValidationPipe, cookie/token/room utils
└── modules/
    ├── orders/              # domain, no routes: branch queue + staff order list, execution time (cron → event)
    ├── branches/            # domain, no routes: branch lookup
    ├── customer/            # everything behind the receipt session cookie
    │   ├── session/         # GET /r/:token (receipt QR → cookie), DELETE /customer/session; the guard
    │   ├── order/           # GET /customer/order
    │   ├── queue/           # GET /orders — the customer's branch only
    │   ├── branch/          # GET /branches — the customer's branch
    │   └── notifications/   # Socket.io /customers: queue and execution time, per branch room
    ├── staff/               # kitchen/counter, every route behind @StaffAuth
    │   ├── auth/            # /staff/auth — login, session cookie, StaffAuthGuard, access/roles.ts (roles → permissions)
    │   ├── users/           # /staff/users — accounts: create, role, move between branches, deactivate
    │   ├── orders/          # /staff/orders (scoped to the user's branch)
    │   ├── products/        # /staff/products
    │   ├── receipts/        # POST /staff/orders/qr-code — reissues the receipt QR of an order
    │   └── notifications/   # Socket.io /admin (staff session checked at handshake)
    └── dev/seeder/          # demo data
```

### Folder rules

**A module folder** is one that holds a `*.module.ts`. Its root keeps only the module and its controllers (and their specs), plus an `index.ts` when other modules use its files. Everything else goes into a subfolder named after what it is:

| Folder | What goes there |
|---|---|
| `services/` | `@Injectable()` business logic (`*.service.ts`) |
| `dto/` | request/response shapes and their Joi schemas (`*.dto.ts`, `XxxDto`) |
| `guards/`, `decorators/`, `gateways/`, `listeners/`, `tasks/` | Nest building blocks of that kind (`tasks/` = `@Cron` jobs) |
| `types/`, `constants/`, `utils/` | plain types, constants, pure functions |
| a domain word (`access/`, `credentials/`, `cookies/`) | a small group of files about one concern, when no kind above fits |

Larger areas nest modules: `customer/` and `staff/` are aggregate modules, each sub-folder is its own module. A spec sits next to the file it tests. `src/architecture.spec.ts` fails if a module root holds anything else.

**Names.** `kebab-case.<kind>.ts`; the class is named after the file (`staff-orders.service.ts` → `StaffOrdersService`). Named exports only.

**Imports.** Inside a module folder: relative (`./services/...`, `../dto/...`). Leaving it: the `@/` alias for `src/` (`@/modules/orders/...`, `@/config/...`). A folder with an `index.ts` is imported only through it, which is its public surface: `import { Order } from "@/shared"`, `import { StaffAuth, StaffPrincipal } from "@/modules/staff/auth"`; files inside the folder import each other relatively, never through their own index. ESLint (`no-restricted-imports`) rejects `../../`, `src/...`, `@/shared/<file>` and `@/modules/staff/auth/<file>` (also `./auth/...`, `../auth/...`).

**Dependencies point one way:** `customer`, `staff` → `orders`, `branches` → `shared`. Domain modules have no routes and no sockets; they publish events (`ORDER_EVENTS` in `shared/events`), and the `notifications` modules decide who gets what. Branch scoping is part of the domain API (every `OrdersQueueService` method takes a `branchId`), so a caller can't forget it.

## Scripts

| Script | Description |
|---|---|
| `npm run start:dev` | Watch mode |
| `npm run start:debug` | Watch mode + Node debugger |
| `npm run build` / `start:prod` | Compile to `dist/` / run the compiled app |
| `npm run lint` | ESLint with `--fix` |
| `npm run test` / `test:e2e` / `test:cov` | Jest unit tests / e2e / coverage |
| `npm run cli:create-admin -- <login> [name]` | Create an admin, or make an account an admin with a new password (from sources; the prod image has `node dist/cli/create-admin.js`) |

Native run needs `packages/api/.env` (copy from [`.example.env`](.example.env)) and a reachable Postgres.

## Tests

- **Unit** (`npm run test`, `src/**/*.spec.ts`): no DB, dependencies are mocked. Cover the customer session (cookie parsing, session resolution and the grace period, the receipt redirect), staff auth (password hashing, roles and branch scope, login/session resolution, the guard, account management rules), branch scoping of the queue, the execution time and `GET /branches`, the seeder, and the folder rule (`architecture.spec.ts`).
- **E2E** (`npm run test:e2e`, `test/*.e2e-spec.ts`): boot the full `AppModule` against a real Postgres and hit it over HTTP (supertest) and socket.io: the receipt flow (create order → `GET /r/:token` → cookie → `GET /customer/order`), rejection without a session, staff login/logout, branch scoping, account management (appoint, hire, move, deactivate), the customer seeing only their own branch (queue, branch details, socket pushes, execution time), the `/customers` and `/admin` handshake checks and branch-only socket pushes. One test walks the Express router and fails if any `/staff` route besides login answers without a session — a new staff controller without `@StaffAuth` breaks it. They need Postgres on `localhost:5432` — `docker compose up -d postgres` or the running dev stack. Credentials are taken from the root `.env`; the tests use a separate database `<DB_NAME>_test`, created automatically (see [`test/e2e-env.ts`](test/e2e-env.ts)), so dev data isn't touched.

## Notes

- `synchronize: true` in [`infrastructure/database/database.module.ts`](src/infrastructure/database/database.module.ts): the schema follows the entities automatically, there are no migrations. Fine while there is no production (reset the dev DB after entity changes); switch to migrations before the first real deploy.
- Staff auth (`modules/staff/auth`): login + scrypt password (`node:crypto`, no native deps), an opaque random token in the HttpOnly `eq_staff_session` cookie, its sha256 in `staff_session`. The account is re-read on every request, so role / branch changes apply at once. Protect a new staff controller with `@StaffAuth("<permission>")` on the class (and `@RequirePermissions` for stricter routes), take the user with `@CurrentStaff()`, and limit data with `restrictedBranchId` / `canAccessBranch` (all from `@/modules/staff/auth`). Changes that must reach open sockets emit `STAFF_ACCESS_EVENTS.ACCESS_CHANGED`.
- Customer auth is the receipt session (`modules/customer/session`): a random claim token per order, only its sha256 in `order.claimTokenHash`; the `eq_session` HttpOnly cookie carries the token itself and is checked against the order on every request, so closing the order (plus `CUSTOMER_SESSION_GRACE_HOURS`) revokes it. There are no JWTs. Flow and endpoints: [root README → Customer flow](../../README.md#customer-flow-receipt-qr).
- The API expects to sit behind the web app's proxy (`/api/*` → `/*`): receipt redirects are relative (`/order`, `/scan-error`), so hitting the API port directly in a browser won't land on the app.
