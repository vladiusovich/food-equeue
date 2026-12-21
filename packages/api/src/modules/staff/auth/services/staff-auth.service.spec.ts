import { ConfigService } from "@nestjs/config";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { createHash } from "crypto";
import { Repository } from "typeorm";
import { STAFF_ACCESS_EVENTS, StaffSession, StaffUser } from "@/shared";
import { hashPassword } from "../credentials/password";
import { StaffAuthService } from "./staff-auth.service";

const now = new Date("2026-12-21T12:00:00Z");
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("StaffAuthService", () => {
    const users = { findOne: jest.fn(), update: jest.fn() };
    const sessions = { findOne: jest.fn(), save: jest.fn(), delete: jest.fn() };
    const events = { emit: jest.fn() };
    const config = {
        get: jest.fn((key: string, fallback?: unknown) => (key === "CUSTOMER_APP_URL" ? "https://eq.test" : fallback)),
    };
    const service = new StaffAuthService(
        users as unknown as Repository<StaffUser>,
        sessions as unknown as Repository<StaffSession>,
        config as unknown as ConfigService,
        events as unknown as EventEmitter2,
    );

    let passwordHash: string;
    const user = (overrides: Partial<StaffUser> = {}) =>
        ({ id: 5, login: "anna", name: "Anna", role: "staff", branchId: 2, isActive: true, passwordHash, ...overrides }) as StaffUser;

    beforeAll(async () => {
        passwordHash = await hashPassword("secret-pass");
    });

    beforeEach(() => jest.clearAllMocks());

    describe("login", () => {
        it("creates a session that stores only the token's hash", async () => {
            users.findOne.mockResolvedValue(user());
            sessions.save.mockImplementation(async (row) => ({ ...row, id: 9 }));

            const result = await service.login("  Anna ", "secret-pass", now);

            expect(users.findOne.mock.calls[0][0].where).toEqual({ login: "anna" });
            expect(result?.principal).toEqual({ sessionId: 9, userId: 5, login: "anna", name: "Anna", role: "staff", branchId: 2 });
            const saved = sessions.save.mock.calls[0][0];
            expect(saved.tokenHash).toBe(sha256(result!.token));
            expect(saved.expiresAt).toEqual(new Date(now.getTime() + 12 * 3600_000));
        });

        it.each([
            ["an unknown login", null, "secret-pass"],
            ["a wrong password", "user", "wrong-pass"],
            ["a deactivated account", { isActive: false }, "secret-pass"],
            ["an unknown role", { role: "root" }, "secret-pass"],
        ])("refuses %s", async (_case, found, password) => {
            users.findOne.mockResolvedValue(found === null ? null : user(found === "user" ? {} : (found as Partial<StaffUser>)));

            await expect(service.login("anna", password, now)).resolves.toBeNull();
            expect(sessions.save).not.toHaveBeenCalled();
        });
    });

    describe("resolve", () => {
        const session = (overrides: Partial<StaffSession> = {}, userOverrides: Partial<StaffUser> = {}) => ({
            id: 9,
            userId: 5,
            expiresAt: new Date(now.getTime() + 1000),
            user: user(userOverrides),
            ...overrides,
        });

        it("returns the principal for a live session, reading the account fresh", async () => {
            sessions.findOne.mockResolvedValue(session({}, { branchId: 3 }));

            await expect(service.resolve("tok", now)).resolves.toMatchObject({ sessionId: 9, userId: 5, branchId: 3 });
            expect(sessions.findOne.mock.calls[0][0].where).toEqual({ tokenHash: sha256("tok") });
        });

        it("rejects a missing, unknown, expired or deactivated session", async () => {
            await expect(service.resolve(undefined, now)).resolves.toBeNull();

            sessions.findOne.mockResolvedValue(null);
            await expect(service.resolve("tok", now)).resolves.toBeNull();

            sessions.findOne.mockResolvedValue(session({ expiresAt: now }));
            await expect(service.resolve("tok", now)).resolves.toBeNull();

            sessions.findOne.mockResolvedValue(session({}, { isActive: false }));
            await expect(service.resolve("tok", now)).resolves.toBeNull();
        });
    });

    it("logout deletes the session and drops its sockets", async () => {
        await service.logout({ sessionId: 9, userId: 5, login: "anna", name: "Anna", role: "staff", branchId: 2 });

        expect(sessions.delete).toHaveBeenCalledWith({ id: 9 });
        expect(events.emit).toHaveBeenCalledWith(STAFF_ACCESS_EVENTS.ACCESS_CHANGED, { userId: 5, sessionId: 9 });
    });

    describe("changeOwnPassword", () => {
        const me = { sessionId: 9, userId: 5, login: "anna", name: "Anna", role: "staff" as const, branchId: 2 };

        it("needs the current password", async () => {
            users.findOne.mockResolvedValue(user());

            await expect(service.changeOwnPassword(me, "wrong-pass", "new-password")).rejects.toMatchObject({
                response: { reason: "wrong_password" },
            });
            expect(users.update).not.toHaveBeenCalled();
        });

        it("stores the new hash and logs out the other sessions", async () => {
            users.findOne.mockResolvedValue(user());

            await service.changeOwnPassword(me, "secret-pass", "new-password");

            expect(users.update.mock.calls[0][1].passwordHash).toMatch(/^scrypt\$/);
            expect(sessions.delete.mock.calls[0][0]).toMatchObject({ userId: 5 });
            expect(events.emit).toHaveBeenCalledWith(STAFF_ACCESS_EVENTS.ACCESS_CHANGED, { userId: 5, exceptSessionId: 9 });
        });
    });
});
