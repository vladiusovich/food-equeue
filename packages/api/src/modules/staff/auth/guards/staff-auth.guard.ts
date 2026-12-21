import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { readCookie } from "@/shared";
import { StaffAuthService } from "../services/staff-auth.service";
import { StaffPrincipal } from "../access/staff-principal";
import { STAFF_SESSION_COOKIE } from "../cookies/staff-session.cookie";
import { hasPermission, isGlobalRole, Permission } from "../access/roles";

export const STAFF_PERMISSIONS_KEY = "staff:permissions";

export type RequestWithStaff = Request & { staff?: StaffPrincipal };

/**
 * Lets a request through when the staff session cookie is valid and the user has every
 * permission required by the class (@StaffAuth) and the handler (@RequirePermissions).
 * 401 = not logged in, 403 = logged in but not allowed.
 */
@Injectable()
export class StaffAuthGuard implements CanActivate {
    constructor(
        private readonly authService: StaffAuthService,
        private readonly reflector: Reflector,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<RequestWithStaff>();
        const principal = await this.authService.resolve(readCookie(request.headers.cookie, STAFF_SESSION_COOKIE));

        if (!principal) {
            throw new UnauthorizedException({ reason: "unauthenticated" });
        }

        if (!isGlobalRole(principal.role) && principal.branchId === null) {
            throw new ForbiddenException({ reason: "no_branch", message: "Your account isn't assigned to a branch" });
        }

        // Class-level and handler-level requirements add up.
        const required = this.reflector.getAllAndMerge<Permission[]>(STAFF_PERMISSIONS_KEY, [context.getClass(), context.getHandler()]);
        const missing = required.filter((permission) => !hasPermission(principal.role, permission));

        if (missing.length) {
            throw new ForbiddenException({ reason: "forbidden", missing });
        }

        request.staff = principal;

        return true;
    }
}
