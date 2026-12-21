/**
 * Creates an admin account, or turns an existing account into an active admin with a new
 * password (recovery when the admin password is lost). Logs the account out everywhere.
 *
 *   node dist/cli/create-admin.js <login> [display name]           (compiled, prod image)
 *   npm run cli:create-admin -- <login> [display name]             (from sources)
 *
 * The password is asked for interactively, or taken from STAFF_ADMIN_PASSWORD.
 * Uses the same env as the API (DB_*, CUSTOMER_APP_URL, ...).
 */
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { createInterface } from "readline";
import { DataSource } from "typeorm";
import { envValidationSchema } from "@/config/env.validation";
import { DatabaseModule } from "@/infrastructure/database/database.module";
import { StaffSession, StaffUser } from "@/shared";
import { hashPassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/modules/staff/auth/credentials/password";
import { LOGIN_PATTERN, normalizeLogin } from "@/modules/staff/auth/credentials/login";

// Only config and the DB: AppModule would also start cron jobs, socket gateways, etc.
@Module({
    imports: [ConfigModule.forRoot({ envFilePath: ".env", isGlobal: true, validationSchema: envValidationSchema }), DatabaseModule],
})
class CreateAdminModule {}

const askHidden = (question: string): Promise<string> =>
    new Promise((resolve, reject) => {
        if (!process.stdin.isTTY) {
            reject(new Error("No terminal to ask for the password: set STAFF_ADMIN_PASSWORD (or use `docker compose exec -it`)."));
            return;
        }

        const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });

        process.stdout.write(question);
        // Don't echo what is typed
        (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = () => undefined;
        rl.question("", (answer) => {
            rl.close();
            process.stdout.write("\n");
            resolve(answer);
        });
    });

const readPassword = async (): Promise<string> => {
    if (process.env.STAFF_ADMIN_PASSWORD) {
        return process.env.STAFF_ADMIN_PASSWORD;
    }

    const password = await askHidden("Password: ");

    if (password !== (await askHidden("Repeat password: "))) {
        throw new Error("Passwords don't match.");
    }

    return password;
};

async function main(): Promise<void> {
    const [rawLogin, ...nameParts] = process.argv.slice(2);

    if (!rawLogin) {
        throw new Error("Usage: create-admin <login> [display name]");
    }

    const login = normalizeLogin(rawLogin);

    if (!LOGIN_PATTERN.test(login)) {
        throw new Error("Login: 3-64 characters, latin letters, digits, '.', '_' or '-'.");
    }

    const password = await readPassword();

    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
        throw new Error(`Password: ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters.`);
    }

    const app = await NestFactory.createApplicationContext(CreateAdminModule, { logger: ["error", "warn"] });

    try {
        const dataSource = app.get(DataSource);
        const users = dataSource.getRepository(StaffUser);
        const existing = await users.findOneBy({ login });
        const fields = { role: "admin", isActive: true, passwordHash: await hashPassword(password) };

        if (existing) {
            await users.update({ id: existing.id }, { ...fields, ...(nameParts.length ? { name: nameParts.join(" ") } : {}) });
            await dataSource.getRepository(StaffSession).delete({ userId: existing.id });
            console.log(`Updated "${login}": now an active admin with the new password.`);
        } else {
            await users.insert({ ...fields, login, name: nameParts.join(" ") || login, branchId: null });
            console.log(`Created admin "${login}".`);
        }
    } finally {
        await app.close();
    }
}

main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
});
