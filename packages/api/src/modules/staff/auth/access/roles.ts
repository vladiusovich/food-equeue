/**
 * Staff roles and what they allow. This file is the only place that knows about roles:
 * guards and services check permissions and scope, never role names. To add a role,
 * add its name to STAFF_ROLES and its definition to ROLES (TypeScript insists on both);
 * the database stores the role as a plain string, so no schema change is needed.
 */

export const PERMISSIONS = ["orders.read", "orders.write", "products.read", "products.write", "users.read", "users.write"] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const STAFF_ROLES = ["admin", "manager", "staff"] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export interface RoleDefinition {
    /**
     * `global`: every branch. `branch`: only the user's own branch: such users must have
     * a branch, and everything they read or change (orders, users) is limited to it.
     */
    scope: "global" | "branch";
    permissions: readonly Permission[];
    /**
     * Roles this role may give to other users. A user may only manage (edit, move,
     * deactivate) accounts whose current role is in this list, so nobody can touch a
     * peer or a superior, nor grant more than this list.
     */
    canAssign: readonly StaffRole[];
}

export const ROLES: Record<StaffRole, RoleDefinition> = {
    // Whole system: products, every branch, any account. Created by the seeder or the CLI.
    admin: {
        scope: "global",
        permissions: PERMISSIONS,
        canAssign: ["admin", "manager", "staff"],
    },
    // Branch manager, appointed by an admin: the branch's orders and its staff accounts.
    manager: {
        scope: "branch",
        permissions: ["orders.read", "orders.write", "products.read", "users.read", "users.write"],
        canAssign: ["staff"],
    },
    // Counter / kitchen: the branch's orders.
    staff: {
        scope: "branch",
        permissions: ["orders.read", "orders.write", "products.read"],
        canAssign: [],
    },
};

export const isStaffRole = (value: unknown): value is StaffRole =>
    typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);

export const hasPermission = (role: StaffRole, permission: Permission): boolean => ROLES[role].permissions.includes(permission);

export const isGlobalRole = (role: StaffRole): boolean => ROLES[role].scope === "global";

export const canAssignRole = (actorRole: StaffRole, role: StaffRole): boolean => ROLES[actorRole].canAssign.includes(role);

export const permissionsOf = (role: StaffRole): Permission[] => [...ROLES[role].permissions];
