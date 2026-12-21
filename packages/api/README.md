# @food-equeue/api

NestJS backend for Food eQueue: REST API for customers and staff, Socket.io gateways for real-time order status, PostgreSQL via TypeORM.

How to run the whole stack (Docker or natively) and all env variables: see the [root README](../../README.md).

## Structure

```
src/
├── main.ts                  # bootstrap; runs the seeder when IS_DEV=true
├── app.module.ts
├── config/                  # env validation (Joi), DB (TypeORM), logger (winston)
├── middlewares/
└── modules/
    ├── client/              # customer-facing
    │   ├── auth/            # POST /customer/auth/identify — order hash → JWT
    │   ├── customers/       # POST /customer/order (JWT)
    │   ├── orders/          # GET /orders, /orders/customer (JWT)
    │   └── notifications/   # Socket.io namespace /customers
    ├── staff/               # kitchen/counter — ⚠️ no auth guards yet
    │   ├── orders/          # /staff/orders
    │   ├── products/        # /staff/products
    │   ├── qr-code/         # GET /staff/orders/qr-code — QR for an order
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

## Notes

- `synchronize: true` in [`config/db.module.ts`](src/config/db.module.ts): the schema follows the entities automatically, there are no migrations. Don't run against data you can't lose.
- Refresh tokens are stubbed out (commented in `customer-auth.service.ts`); only access tokens are issued.
