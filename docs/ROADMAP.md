# Roadmap

What's left to do, grouped by area. Tick an item (`[x]`) in the same commit that does it, and add new items where they belong. Priority: **P1** must be done before the API faces the internet, **P2** soon, **P3** when it becomes relevant.

Last reviewed: 2026-12-21.

## Security

- [ ] **P1 — Rate-limit `POST /staff/auth/login`.** Today a password can be guessed online without limit. Limit per IP and per login (e.g. 5 failures → back-off), counting the real client IP behind nginx (`X-Forwarded-For` + Express `trust proxy`).
- [ ] **P1 — Raise scrypt cost to the OWASP minimum (`N=2^17`, r=8, p=1).** Now `N=2^14`. The parameters are stored in each hash, so: hash new passwords with the new cost and re-hash on the next successful login. Do it together with rate limiting: 128 MiB per attempt is otherwise a memory-DoS lever. (`packages/api/src/modules/staff/auth/credentials/password.ts`)
- [ ] **P1 — Enforce `Secure` staff cookie in production.** It is derived from `CUSTOMER_APP_URL` being https; a misconfigured `http://` would send it in clear. On https, name it `__Host-eq_staff_session` (the browser then rejects it without `Secure`, with a `Domain`, or with a path other than `/`) and add HSTS in nginx.
- [ ] **P2 — Check `Origin` on socket.io handshakes** (`allowRequest`) for `/admin` and `/customers`. WebSockets aren't covered by CORS; today only `SameSite` keeps other sites out. Defense in depth for old browsers and sibling subdomains.
- [ ] **P2 — Serve the staff app from its own origin** (e.g. `staff.example.com`) when it is built. On the customer origin, an XSS in the customer app could send requests with a staff session (HttpOnly hides the cookie, but the browser still attaches it).
- [ ] **P3 — Mask receipt tokens in nginx access logs** (`/api/r/<token>` is logged; anyone with the logs could open the order).
- [ ] **P3 — "Change password on next login" flag** after an admin/manager reset (today the admin knows the issued password).
- [ ] **P3 — Drop staff sockets when the session expires by time** (now only logout / deactivation / access changes drop them).
- [ ] **P3 — Audit log** of account changes (who appointed, moved, deactivated whom).

## Tests

Gaps found by coverage after the staff auth work (unit + e2e).

- [ ] **P2 — Socket drop on access change.** Keep an `/admin` socket open while the user is moved to another branch / deactivated / logs out; assert it is disconnected and reconnects into the new branch's room (`staff/notifications/gateways/staff.gateway.ts` `handleAccessChanged`).
- [ ] **P2 — Validation errors (400).** Short password, bad login format, unknown role, unknown order status, empty `PATCH`. And mass assignment: extra fields such as `passwordHash` / `isActive` in `POST /staff/users` must be dropped (`JoiValidationPipe` with `stripUnknown`).
- [ ] **P2 — `/admin` handshake `forbidden`** (branch role without a branch), invalid `branchId` in `staff.user.join`.
- [ ] **P2 — CLI `create-admin`.** Move the create/promote logic into a function and test it on the e2e database, including the recovery path (existing login → active admin, sessions deleted), which hasn't been run even manually.
- [ ] **P3 — Admin product writes** (`POST`/`PUT`/`DELETE /staff/products` succeed for admin); only the cashier's 403 is tested.
- [ ] **P3 — Small staff-auth details:** a hash is computed for unknown logins (timing), expired sessions are purged on login, `Secure` staff cookie on https.

## Bugs

- [x] **P2 — `GET /branches?id=`**: the web app passes a branch id, the API (`BranchService.getBranch`) treats it as an order id. The endpoint is also public. *(Fixed: needs the customer session and returns its branch; another `id` → 404.)*
- [x] **P3 — Customer queue mixes branches**: `GET /orders` (and its socket push) lists order numbers of every branch, not only the customer's. *(Fixed, together with the execution time, which is now per branch and pushed to that branch only.)*
- [x] **P3 — `PUT /staff/orders` emits `order.updated` with an odd payload** (`{ ...toUpdateOrder, updatedOrder }`) and event names are string literals instead of `ORDER_EVENTS`.
- [x] **P3 — `Order.branch` has a stray `@JoinTable()`** on a `ManyToOne` relation (`shared/entities/order.entity.ts`). *(Removed; TypeORM ignored it, the schema is unchanged.)*
- [x] **P3 — Execution time ignores delivered orders**: the average counts only orders still in status `ready` (`modules/orders/services/execution-time.service.ts`), so a delivered order drops out and an idle branch falls back to its `defaultOrderExecutionTime`. Count every order with a `readyAt` today instead. *(Fixed: every order of today with a `readyAt`, whatever its status now.)*

## Product / architecture

- [ ] **P2 — Staff app**: a separate SvelteKit PWA package (`packages/staff-web`), login form → cookie, guarded layout, `/admin` socket; same-origin proxy like `packages/web` (see `docs/ARCHITECTURE-ANALYSIS.md` §3).
- [ ] **P2 — `packages/shared`** for order/status/branch types before the staff app duplicates them a third time.
- [ ] **P3 — Request validation for the remaining endpoints** (products, customer side) with `JoiValidationPipe`, like the staff orders and users ones.
- [ ] **P3 — Socket.io Redis adapter** once the API runs on more than one instance (events between instances are lost otherwise; `ACCESS_CHANGED` is in-process too).

## Before the first production deploy

There is no production yet; the database is disposable (`synchronize: true`). When that changes:

- [ ] **Switch to TypeORM migrations** and turn `synchronize` off.
- [ ] Everything marked **P1** above.
- [ ] Keep the API port private (customers and staff go through the web origin), `SEED_DEMO_DATA=false`, create the first admin with `create-admin`.
- [ ] Decide on CI (lint, unit, e2e, Postman collection via newman).
