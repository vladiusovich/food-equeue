import { canAssignRole, hasPermission, isStaffRole, PERMISSIONS, ROLES, STAFF_ROLES } from "./roles";
import { canAccessBranch, resolveTargetBranchId, restrictedBranchId, StaffPrincipal } from "./staff-principal";

const principal = (overrides: Partial<StaffPrincipal>): StaffPrincipal => ({
    sessionId: 1,
    userId: 1,
    login: "u",
    name: "U",
    role: "staff",
    branchId: 1,
    ...overrides,
});

describe("roles", () => {
    it("defines every role with known permissions and assignable roles", () => {
        for (const role of STAFF_ROLES) {
            expect(ROLES[role].permissions.every((p) => PERMISSIONS.includes(p))).toBe(true);
            expect(ROLES[role].canAssign.every(isStaffRole)).toBe(true);
        }
    });

    it("lets admins appoint managers and managers hire only staff", () => {
        expect(canAssignRole("admin", "manager")).toBe(true);
        expect(canAssignRole("manager", "staff")).toBe(true);
        expect(canAssignRole("manager", "manager")).toBe(false);
        expect(canAssignRole("manager", "admin")).toBe(false);
        expect(canAssignRole("staff", "staff")).toBe(false);
    });

    it("keeps products and accounts away from cashiers", () => {
        expect(hasPermission("staff", "orders.write")).toBe(true);
        expect(hasPermission("staff", "users.read")).toBe(false);
        expect(hasPermission("manager", "products.write")).toBe(false);
    });

    it("rejects unknown role names from the database", () => {
        expect(isStaffRole("admin")).toBe(true);
        expect(isStaffRole("root")).toBe(false);
        expect(isStaffRole(undefined)).toBe(false);
    });
});

describe("branch scope", () => {
    const admin = principal({ role: "admin", branchId: null });
    const cashier = principal({ role: "staff", branchId: 1 });

    it("limits branch roles to their branch and lets global roles see all", () => {
        expect(restrictedBranchId(admin)).toBeNull();
        expect(restrictedBranchId(cashier)).toBe(1);
        expect(canAccessBranch(cashier, 1)).toBe(true);
        expect(canAccessBranch(cashier, 2)).toBe(false);
        expect(canAccessBranch(cashier, null)).toBe(false);
        expect(canAccessBranch(admin, 2)).toBe(true);
    });

    it("puts new records in the user's own branch", () => {
        expect(resolveTargetBranchId(cashier, undefined)).toBe(1);
        expect(resolveTargetBranchId(cashier, 1)).toBe(1);
        expect(() => resolveTargetBranchId(cashier, 2)).toThrow("own branch");
        expect(resolveTargetBranchId(admin, 2)).toBe(2);
        expect(resolveTargetBranchId(admin, undefined)).toBeNull();
    });
});
