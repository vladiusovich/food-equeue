import { permissionsOf, ROLES } from "../access/roles";
import { StaffPrincipal } from "../access/staff-principal";

/** What the staff app needs to know about the logged-in user to build its UI. */
export const toStaffMeDto = (principal: StaffPrincipal) => ({
    id: principal.userId,
    login: principal.login,
    name: principal.name,
    role: principal.role,
    scope: ROLES[principal.role].scope,
    branchId: principal.branchId,
    permissions: permissionsOf(principal.role),
});

export type StaffMeDto = ReturnType<typeof toStaffMeDto>;
