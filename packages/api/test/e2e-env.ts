import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

/**
 * Env for e2e tests. DB credentials come from the root .env (the one
 * docker-compose uses), so the tests run against the compose postgres
 * (`docker compose up -d postgres` or the dev stack) on localhost:5432,
 * but in a separate `<DB_NAME>_test` database: schema is synced there
 * (synchronize: true), real dev data is never touched.
 * Already-set process.env values win, so CI can override anything.
 */
export function loadE2eEnv(): void {
    const rootEnv = resolve(__dirname, "../../../.env");
    const fromFile: Record<string, string> = {};

    if (existsSync(rootEnv)) {
        for (const line of readFileSync(rootEnv, "utf8").split(/\r?\n/)) {
            const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
            if (match) fromFile[match[1]] = match[2];
        }
    }

    const defaults: Record<string, string> = {
        PORT: "3000",
        IS_DEV: "false",
        IS_LOCAL_NETWORK_DEPLOY: "false",
        CLIENT_APP_URL: "http://localhost:5173/authorize",
        CLIENT_APP_LOCAL_NETWORK_URL: "http://localhost:5173/authorize",
        JWT_SECRET: "e2e_secret",
        JWT_EXPIRES_IN: "3600s",
        DB_HOST: "localhost",
        DB_PORT: "5432",
        DB_USER: fromFile.DB_USER ?? "food_equeue",
        DB_PASSWORD: fromFile.DB_PASSWORD ?? "change_me",
        DB_NAME: `${fromFile.DB_NAME ?? "food_equeue"}_test`,
    };

    for (const [key, value] of Object.entries(defaults)) {
        process.env[key] ??= value;
    }
}
