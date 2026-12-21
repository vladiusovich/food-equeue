# @food-equeue/api

NestJS backend for Food eQueue: REST API for customers and staff, Socket.io gateways for real-time order status, PostgreSQL via TypeORM.

How to run the whole stack (Docker or natively) and all env variables: see the [root README](../../README.md).

## Structure

```
src/
├── main.ts                  # bootstrap; runs the seeder when SEED_DEMO_DATA=true
├── app.module.ts
├── config/                  # env validation (Joi), DB (TypeORM), logger (winston)
├── middlewares/
└── modules/
    ├── client/              # customer-facing
    │   ├── session/         # GET /r/:token — receipt QR → session cookie; guard for customer routes
    │   ├── customers/       # GET /customer/order (session)
    │   ├── orders/          # GET /orders (session)
    │   └── notifications/   # Socket.io namespace /customers (session checked at handshake)
    ├── staff/               # kitchen/counter — ⚠️ no auth guards yet
    │   ├── orders/          # /staff/orders
    │   ├── products/        # /staff/products
    │   ├── qr-code/         # GET /staff/orders/qr-code — reissues the receipt QR of an order
    │   └── notifications/   # Socket.io namespace /admin
    ├── core/
    │   ├── branches/        # GET /branches
    │   ├── execution-calculator/  # recalculates order execution times (cron, every 10s)
    │   └── seeder/          # sample data for dev
    └── shared/              # TypeORM entities, domain events, shared types
```

Modules talk to each other through domain events (`@nestjs/event-emitter`): staff order changes emit events, the notification listeners push fresh order status to the branch room over Socket.io.

## Scripts

| Script | Description |
|---|---|
| `npm run start:dev` | Watch mode |
| `npm run start:debug` | Watch mode + Node debugger |
| `npm run build` / `start:prod` | Compile to `dist/` / run the compiled app |
| `npm run lint` | ESLint with `--fix` |
| `npm run test` / `test:e2e` / `test:cov` | Jest unit tests / e2e / coverage |

Native run needs `packages/api/.env` (copy from [`.example.env`](.example.env)) and a reachable Postgres.

## Tests

- **Unit** (`npm run test`, `src/**/*.spec.ts`): no DB, dependencies are mocked. Cover the customer session (cookie parsing, session resolution and the grace period, the receipt redirect), the execution-time calculator, the seeder and `OrdersController`.
- **E2E** (`npm run test:e2e`, `test/*.e2e-spec.ts`): boot the full `AppModule` against a real Postgres and hit it over HTTP (supertest) and socket.io: the receipt flow (create order → `GET /r/:token` → cookie → `GET /customer/order`), rejection without a session, and the `/customers` handshake check. They need Postgres on `localhost:5432` — `docker compose up -d postgres` or the running dev stack. Credentials are taken from the root `.env`; the tests use a separate database `<DB_NAME>_test`, created automatically (see [`test/e2e-env.ts`](test/e2e-env.ts)), so dev data isn't touched.

## Notes

- `synchronize: true` in [`config/db.module.ts`](src/config/db.module.ts): the schema follows the entities automatically, there are no migrations. Don't run against data you can't lose.
- Customer auth is the receipt session (`modules/client/session`): a random claim token per order, only its sha256 in `order.claimTokenHash`; the `eq_session` HttpOnly cookie carries the token itself and is checked against the order on every request, so closing the order (plus `CUSTOMER_SESSION_GRACE_HOURS`) revokes it. There are no JWTs. Flow and endpoints: [root README → Customer flow](../../README.md#customer-flow-receipt-qr).
- The API expects to sit behind the web app's proxy (`/api/*` → `/*`): receipt redirects are relative (`/order`, `/scan-error`), so hitting the API port directly in a browser won't land on the app.
