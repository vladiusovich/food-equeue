import { DataSource } from "typeorm";
import { loadE2eEnv } from "./e2e-env";

// Creates the e2e database if it doesn't exist yet (postgres only creates DB_NAME on first start).
export default async function globalSetup(): Promise<void> {
    loadE2eEnv();

    const client = new DataSource({
        type: "postgres",
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: "postgres",
    });

    try {
        await client.initialize();
    } catch (error) {
        throw new Error(
            `e2e: can't reach Postgres at ${process.env.DB_HOST}:${process.env.DB_PORT} — start it with ` +
                "`docker compose up -d postgres` (or the dev stack). " +
                String(error),
        );
    }

    const dbName = process.env.DB_NAME!;
    const rows: unknown[] = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (rows.length === 0) {
        await client.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
    }

    await client.destroy();
}
