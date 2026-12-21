import tailwindcss from "@tailwindcss/vite";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

// Same setup as nginx in prod: the API lives under the app's own origin, so the
// browser sends the HttpOnly session cookie (set by the receipt link) with every call.
// In the Docker dev stack the API is reachable as http://api:3000 (set by docker-compose.dev.yml).
const apiTarget = process.env.API_PROXY_TARGET ?? "http://localhost:3000";

export default defineConfig({
    plugins: [tailwindcss(), sveltekit()],
    server: {
        host: true,
        // Docker Desktop bind mounts don't reliably forward inotify events,
        // so the default file watcher misses changes — poll only inside the
        // dev container (CHOKIDAR_USEPOLLING set by docker-compose.dev.yml).
        watch: process.env.CHOKIDAR_USEPOLLING ? { usePolling: true } : undefined,
        proxy: {
            "/api": {
                target: apiTarget,
                rewrite: (path) => path.replace(/^\/api/, ""),
            },
            "/socket.io": {
                target: apiTarget,
                ws: true,
            },
        },
    },
});
