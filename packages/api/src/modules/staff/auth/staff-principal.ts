import { ForbiddenException } from "@nestjs/common";
import { isGlobalRole, StaffRole } from "./roles";

/** The logged-in staff user, resolved from the session cookie on every request. */
export interface StaffPrincipal {
    sessionId: number;
    userId: number;
    login: string;
    name: string;
    role: StaffRole;
    branchId: number | null;
}

/**
 * The branch the principal is limited to, or `null` when the role sees every branch.
 * The guard rejects branch-scoped users without a branch, so for them this is a number.
 */
export const restrictedBranchId = (principal: StaffPrincipal): number | null => (isGlobalRole(principal.role) ? null : principal.branchId);

export const canAccessBranch = (principal: StaffPrincipal, branchId: number | null | undefined): boolean => {
    const restricted = restrictedBranchId(principal);

    return restricted === null || restricted === branchId;
};

/**
 * The branch a new record (order, user) goes to: branch-scoped users always work in their
 * own branch and may not name another one; global users must name it.
 */
export const resolveTargetBranchId = (principal: StaffPrincipal, requested: number | null | undefined): number | null => {
    const restricted = restrictedBranchId(principal);

    if (restricted === null) {
        return requested ?? null;
    }

    if (requested !== undefined && requested !== null && requested !== restricted) {
        throw new ForbiddenException({ reason: "other_branch", message: "You can only work with your own branch" });
    }

    return restricted;
};
