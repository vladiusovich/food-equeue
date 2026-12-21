# @food-equeue/web

Customer-facing client for Food eQueue: after scanning the QR code on their ticket, a customer sees their order status and the branch queue in real time, and gets notified (vibration / notification) when the order is ready.

SvelteKit 2 + Svelte 5 runes, built as a static SPA (`adapter-static`, served by nginx in Docker). UI: Tailwind CSS 4 + Skeleton UI.

How to run the whole stack (Docker or natively): see the [root README](../../README.md).

## Pages

| Route | Purpose |
|---|---|
| `/` | Landing: "scan your ticket QR code"; redirects to `/order` when there is a session |
| `/order` | Customer's order status, branch queue, notifications, "order ready" button |
| `/scan-error?reason=not_found\|expired` | Receipt link didn't work, or the order is closed |
| `/board` | Branch orders board (all orders of the branch) |
| `/dev` | UI kit showcase (typography, buttons, chips, placeholders) |

## Structure

```
src/lib/
├── api/
│   ├── http/                # Axios client, URLs, interceptors (401 → session lost, network reachability)
│   ├── requests/            # FoodServiceApi — REST calls
│   └── socketApiListner/    # Socket.io client for the /customers namespace
├── stores/                  # app state (Svelte 5 runes): user/session, orders, branch, network, notifications
├── components/
│   ├── ui/                  # generic UI kit
│   └── shared/              # app-specific components
├── types/                   # API/domain types (duplicated from the API — no shared package yet)
└── themes/                  # Skeleton theme
```

## Session (receipt QR)

The app never handles a token. The receipt QR opens `GET /api/r/<token>` on the API, which sets an `HttpOnly` session cookie and redirects to `/order` (or `/scan-error`). The app then just calls the API: `GET /api/customer/order` tells whether there is a session (`200`) or not (`401` with `reason`), and the `/customers` socket is opened only after that, its handshake carrying the same cookie.

That requires the API to be on the app's origin: nginx (`nginx.conf`) and the vite dev server (`vite.config.ts`) proxy `/api/*` (prefix stripped) and `/socket.io/*` to it. No API URL is configured in the app.

| Variable | Where | Default |
|---|---|---|
| `API_PROXY_TARGET` | `vite dev` only | `http://localhost:3000` (`http://api:3000` in the Docker dev stack) |

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Vite dev server (port 5173; the Docker dev stack publishes it on 5000) |
| `npm run build` / `preview` | Static build to `build/` / preview it |
| `npm run check` | `svelte-check` type checking |
