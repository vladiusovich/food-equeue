import { applyDecorators, createParamDecorator, ExecutionContext, SetMetadata, UseGuards } from "@nestjs/common";
import { RequestWithStaff, STAFF_PERMISSIONS_KEY, StaffAuthGuard } from "../guards/staff-auth.guard";
import { Permission } from "../access/roles";
import { StaffPrincipal } from "../access/staff-principal";

/**
 * Put on a staff controller class: every route needs a staff session, plus the listed
 * permissions. Add per-route requirements with @RequirePermissions.
 * Use it once per class: guards from @UseGuards run once per listing.
 */
export const StaffAuth = (...permissions: Permission[]) =>
    applyDecorators(SetMetadata(STAFF_PERMISSIONS_KEY, permissions), UseGuards(StaffAuthGuard));

/** Extra permissions for one route, on top of those of its class's @StaffAuth. */
export const RequirePermissions = (...permissions: Permission[]) => SetMetadata(STAFF_PERMISSIONS_KEY, permissions);

/** The logged-in staff user; only on routes behind @StaffAuth. */
export const CurrentStaff = createParamDecorator(
    (_data: unknown, context: ExecutionContext): StaffPrincipal => context.switchToHttp().getRequest<RequestWithStaff>().staff!,
);
