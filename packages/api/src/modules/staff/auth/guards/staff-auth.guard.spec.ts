import { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { StaffAuthGuard, RequestWithStaff } from "./staff-auth.guard";
import { StaffAuthService } from "../services/staff-auth.service";
import { RequirePermissions, StaffAuth } from "../decorators/staff-auth.decorators";
import { StaffPrincipal } from "../access/staff-principal";

@StaffAuth("orders.read")
class Routes {
    @RequirePermissions("users.write")
    manageUsers() {}

    readOrders() {}
}

describe("StaffAuthGuard", () => {
    const authService = { resolve: jest.fn<Promise<StaffPrincipal | null>, [string | undefined]>() };
    const guard = new StaffAuthGuard(authService as unknown as StaffAuthService, new Reflector());

    const context = (handler: keyof Routes, cookie?: string) => {
        const request = { headers: { cookie } } as RequestWithStaff;
        const ctx = {
            switchToHttp: () => ({ getRequest: () => request }),
            getClass: () => Routes,
            getHandler: () => Routes.prototype[handler],
        } as unknown as ExecutionContext;

        return { ctx, request };
    };
    const principal = (overrides: Partial<StaffPrincipal>): StaffPrincipal => ({
        sessionId: 1,
        userId: 1,
        login: "u",
        name: "U",
        role: "staff",
        branchId: 1,
        ...overrides,
    });

    it("reads the staff cookie and exposes the principal to the handler", async () => {
        authService.resolve.mockResolvedValue(principal({}));
        const { ctx, request } = context("readOrders", "eq_session=customer; eq_staff_session=tok");

        await expect(guard.canActivate(ctx)).resolves.toBe(true);
        expect(authService.resolve).toHaveBeenCalledWith("tok");
        expect(request.staff?.userId).toBe(1);
    });

    it("answers 401 without a valid session", async () => {
        authService.resolve.mockResolvedValue(null);

        await expect(guard.canActivate(context("readOrders").ctx)).rejects.toMatchObject({ status: 401 });
    });

    it("adds handler permissions to the class ones (403 when one is missing)", async () => {
        authService.resolve.mockResolvedValue(principal({ role: "staff" }));
        await expect(guard.canActivate(context("manageUsers", "eq_staff_session=t").ctx)).rejects.toMatchObject({
            status: 403,
            response: { missing: ["users.write"] },
        });

        authService.resolve.mockResolvedValue(principal({ role: "manager" }));
        await expect(guard.canActivate(context("manageUsers", "eq_staff_session=t").ctx)).resolves.toBe(true);
    });

    it("refuses branch roles without a branch", async () => {
        authService.resolve.mockResolvedValue(principal({ role: "manager", branchId: null }));

        await expect(guard.canActivate(context("readOrders", "eq_staff_session=t").ctx)).rejects.toMatchObject({
            status: 403,
            response: { reason: "no_branch" },
        });
    });
});
