import tailwindcss from "@tailwindcss/vite";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [tailwindcss(), sveltekit()],
    server: {
        host: true,
        // Docker Desktop bind mounts don't reliably forward inotify events,
        // so the default file watcher misses changes — poll only inside the
        // dev container (CHOKIDAR_USEPOLLING set by docker-compose.dev.yml).
        watch: process.env.CHOKIDAR_USEPOLLING ? { usePolling: true } : undefined,
    },
});
