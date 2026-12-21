import { Repository } from "typeorm";
import { Branch, StaffUser } from "@/shared";
import { StaffAuthService } from "@/modules/staff/auth/services/staff-auth.service";
import { StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";
import { StaffUsersService } from "./staff-users.service";

describe("StaffUsersService", () => {
    let rows: StaffUser[];
    const users = {
        find: jest.fn(),
        findOneBy: jest.fn(async ({ id }: { id: number }) => rows.find((row) => row.id === id) ?? null),
        findOneByOrFail: jest.fn(async ({ id }: { id: number }) => rows.find((row) => row.id === id)),
        existsBy: jest.fn(async ({ login }: { login: string }) => rows.some((row) => row.login === login)),
        save: jest.fn(async (row: Partial<StaffUser>) => ({ ...row, id: 100 })),
        update: jest.fn(async ({ id }: { id: number }, patch: Partial<StaffUser>) => {
            Object.assign(rows.find((row) => row.id === id)!, patch);
        }),
    };
    const branches = { existsBy: jest.fn(async ({ id }: { id: number }) => [1, 2].includes(id)) };
    const auth = { revokeSessions: jest.fn(), emitAccessChanged: jest.fn() };
    const service = new StaffUsersService(
        users as unknown as Repository<StaffUser>,
        branches as unknown as Repository<Branch>,
        auth as unknown as StaffAuthService,
    );

    const account = (id: number, role: string, branchId: number | null) =>
        ({ id, login: `u${id}`, name: `U${id}`, role, branchId, isActive: true }) as StaffUser;
    const actor = (user: StaffUser): StaffPrincipal => ({
        sessionId: 1,
        userId: user.id,
        login: user.login,
        name: user.name,
        role: user.role as StaffPrincipal["role"],
        branchId: user.branchId,
    });

    const admin = () => actor(rows[0]);
    const manager1 = () => actor(rows[1]);

    beforeEach(() => {
        jest.clearAllMocks();
        rows = [
            account(1, "admin", null),
            account(2, "manager", 1),
            account(3, "staff", 1),
            account(4, "staff", 2),
            account(5, "manager", 2),
        ];
    });

    describe("list", () => {
        it("shows a manager only their branch, whatever they ask for", async () => {
            users.find.mockResolvedValue([]);

            await service.list(manager1(), 2);

            expect(users.find.mock.calls[0][0].where).toEqual({ branchId: 1 });
        });

        it("lets an admin see all or filter", async () => {
            users.find.mockResolvedValue([]);

            await service.list(admin());
            await service.list(admin(), 2);

            expect(users.find.mock.calls.map((call) => call[0].where)).toEqual([{}, { branchId: 2 }]);
        });
    });

    describe("create", () => {
        const request = { login: "New.User", name: "New", password: "password1" };

        it("lets an admin appoint a branch manager", async () => {
            const created = await service.create(admin(), { ...request, role: "manager", branchId: 2 });

            expect(created).toMatchObject({ login: "new.user", role: "manager", branchId: 2 });
            expect(created).not.toHaveProperty("passwordHash");
            expect(users.save.mock.calls[0][0].passwordHash).toMatch(/^scrypt\$/);
        });

        it("puts a manager's new staff into the manager's branch", async () => {
            await expect(service.create(manager1(), { ...request, role: "staff" })).resolves.toMatchObject({ branchId: 1 });
        });

        it("doesn't let a manager hire into another branch or appoint managers", async () => {
            await expect(service.create(manager1(), { ...request, role: "staff", branchId: 2 })).rejects.toMatchObject({ status: 403 });
            await expect(service.create(manager1(), { ...request, role: "manager" })).rejects.toMatchObject({ status: 403 });
        });

        it("requires an existing branch for branch roles", async () => {
            await expect(service.create(admin(), { ...request, role: "staff" })).rejects.toMatchObject({
                response: { reason: "branch_required" },
            });
            await expect(service.create(admin(), { ...request, role: "staff", branchId: 9 })).rejects.toMatchObject({
                response: { reason: "branch_not_found" },
            });
        });

        it("refuses a taken login", async () => {
            await expect(service.create(admin(), { ...request, login: "U3", role: "staff", branchId: 1 })).rejects.toMatchObject({
                status: 409,
            });
        });
    });

    describe("update", () => {
        it("moves a user to another branch and reconnects their sockets", async () => {
            const moved = await service.update(admin(), 3, { branchId: 2 });

            expect(moved.branchId).toBe(2);
            expect(auth.emitAccessChanged).toHaveBeenCalledWith({ userId: 3 });
            expect(auth.revokeSessions).not.toHaveBeenCalled();
        });

        it("logs a user out everywhere on deactivation or password reset", async () => {
            await service.update(manager1(), 3, { isActive: false });
            await service.update(manager1(), 3, { password: "another-pass" });

            expect(auth.revokeSessions.mock.calls).toEqual([[3], [3]]);
        });

        it("hides other branches' accounts from a manager", async () => {
            await expect(service.update(manager1(), 4, { name: "x" })).rejects.toMatchObject({ status: 404 });
        });

        it("doesn't let a manager move staff out of the branch or touch a peer", async () => {
            await expect(service.update(manager1(), 3, { branchId: 2 })).rejects.toMatchObject({ status: 403 });
            rows.push(account(6, "manager", 1));
            await expect(service.update(manager1(), 6, { name: "x" })).rejects.toMatchObject({ status: 403 });
        });

        it("doesn't let a manager promote staff", async () => {
            await expect(service.update(manager1(), 3, { role: "manager" })).rejects.toMatchObject({ status: 403 });
        });

        it("forbids changing your own role, status or password, but allows your name", async () => {
            await expect(service.update(admin(), 1, { role: "staff" })).rejects.toMatchObject({ response: { reason: "self" } });
            await expect(service.update(admin(), 1, { isActive: false })).rejects.toMatchObject({ response: { reason: "self" } });
            await expect(service.update(manager1(), 2, { name: "Boss" })).resolves.toMatchObject({ name: "Boss" });
        });

        it("demoting an admin to a branch role needs a branch", async () => {
            rows.push(account(7, "admin", null));

            await expect(service.update(admin(), 7, { role: "staff" })).rejects.toMatchObject({
                response: { reason: "branch_required" },
            });
            await expect(service.update(admin(), 7, { role: "staff", branchId: 1 })).resolves.toMatchObject({ role: "staff", branchId: 1 });
        });
    });
});
