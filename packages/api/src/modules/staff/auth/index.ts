// The public surface of staff/auth: import from "@/modules/staff/auth", never from its files.
// Files inside auth/ import each other relatively and never through this index.
export { StaffAuthModule } from "./staff-auth.module";
export { StaffAuthService } from "./services/staff-auth.service";

// Protecting routes
export { CurrentStaff, RequirePermissions, StaffAuth } from "./decorators/staff-auth.decorators";

// Who the user is and what they may do
export type { StaffPrincipal } from "./access/staff-principal";
export { canAccessBranch, resolveTargetBranchId, restrictedBranchId } from "./access/staff-principal";
export type { Permission, StaffRole } from "./access/roles";
export { canAssignRole, hasPermission, isGlobalRole, isStaffRole, STAFF_ROLES } from "./access/roles";

// Credentials (also used by the seeder and the create-admin CLI)
export { hashPassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, verifyPassword } from "./credentials/password";
export { LOGIN_PATTERN, normalizeLogin } from "./credentials/login";

// The socket handshake reads the same cookie as HTTP
export { STAFF_SESSION_COOKIE } from "./cookies/staff-session.cookie";
