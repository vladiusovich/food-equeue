# @food-equeue/web

Customer-facing client for Food eQueue: after scanning the QR code on their ticket, a customer sees their order status and the branch queue in real time, and gets notified (vibration / notification) when the order is ready.

SvelteKit 2 + Svelte 5 runes, built as a static SPA (`adapter-static`, served by nginx in Docker). UI: Tailwind CSS 4 + Skeleton UI.

How to run the whole stack (Docker or natively): see the [root README](../../README.md).

## Pages

| Route | Purpose |
|---|---|
| `/` | Landing: "scan your ticket QR code" |
| `/authorize?hash=...` | QR code target: exchanges the order hash for a JWT, then redirects to `/order` |
| `/order` | Customer's order status, branch queue, notifications, "order ready" button |
| `/board` | Branch orders board (all orders of the branch) |
| `/dev` | UI kit showcase (typography, buttons, chips, placeholders) |

## Structure

```
src/lib/
├── api/
│   ├── http/                # Axios client, URLs, interceptors (token, 401 redirect, network reachability)
│   ├── requests/            # FoodServiceApi — REST calls
│   └── socketApiListner/    # Socket.io client for the /customers namespace
├── stores/                  # app state (Svelte 5 runes): auth, user, orders, branch, network, notifications
├── components/
│   ├── ui/                  # generic UI kit
│   └── shared/              # app-specific components
├── types/                   # API/domain types (duplicated from the API — no shared package yet)
└── themes/                  # Skeleton theme
```

## Environment

Read at build time via `$env/static/public`, so for the prod Docker image they are baked in and changing them needs a rebuild. In `vite dev` they are read on startup.

| Variable | Example |
|---|---|
| `PUBLIC_FOOD_SERVER_URL` | `http://localhost:3000` |
| `PUBLIC_FOOD_SERVER_SOCKET_URL` | `http://localhost:3000/customers` |

For a native run put them in `packages/web/.env`.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Vite dev server (port 5173) |
| `npm run build` / `preview` | Static build to `build/` / preview it |
| `npm run check` | `svelte-check` type checking |
