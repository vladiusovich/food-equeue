import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import Joi from "joi";
import { JoiValidationPipe } from "src/modules/shared/pipes/joi-validation.pipe";
import { StaffAuthService } from "./staff-auth.service";
import { StaffAuthGuard } from "./staff-auth.guard";
import { CurrentStaff } from "./staff-auth.decorators";
import { StaffPrincipal } from "./staff-principal";
import { STAFF_SESSION_COOKIE, staffSessionCookieOptions } from "./staff-session.cookie";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./password";
import { permissionsOf, ROLES } from "./roles";

interface LoginRequest {
    login: string;
    password: string;
}

interface ChangePasswordRequest {
    currentPassword: string;
    newPassword: string;
}

const loginSchema = Joi.object<LoginRequest>({
    login: Joi.string().max(64).required(),
    password: Joi.string().max(PASSWORD_MAX_LENGTH).required(),
});

const changePasswordSchema = Joi.object<ChangePasswordRequest>({
    currentPassword: Joi.string().max(PASSWORD_MAX_LENGTH).required(),
    newPassword: Joi.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH).required(),
});

/** What the staff app needs to know about the logged-in user to build its UI. */
const describe = (principal: StaffPrincipal) => ({
    id: principal.userId,
    login: principal.login,
    name: principal.name,
    role: principal.role,
    scope: ROLES[principal.role].scope,
    branchId: principal.branchId,
    permissions: permissionsOf(principal.role),
});

@Controller("staff/auth")
export class StaffAuthController {
    constructor(private readonly authService: StaffAuthService) {}

    /** Sets the HttpOnly session cookie. The only staff route that works without a session. */
    @Post("login")
    @HttpCode(200)
    async login(@Body(new JoiValidationPipe(loginSchema)) body: LoginRequest, @Res({ passthrough: true }) res: Response) {
        const result = await this.authService.login(body.login, body.password);

        if (!result) {
            throw new UnauthorizedException({ reason: "invalid_credentials", message: "Wrong login or password" });
        }

        res.cookie(
            STAFF_SESSION_COOKIE,
            result.token,
            staffSessionCookieOptions(this.authService.useSecureCookie, this.authService.sessionTtlMs),
        );

        return describe(result.principal);
    }

    @Post("logout")
    @HttpCode(204)
    @UseGuards(StaffAuthGuard)
    async logout(@CurrentStaff() principal: StaffPrincipal, @Res({ passthrough: true }) res: Response): Promise<void> {
        await this.authService.logout(principal);
        // No maxAge here: in Express 4 it would override the past expiry and keep the cookie
        res.clearCookie(STAFF_SESSION_COOKIE, staffSessionCookieOptions(this.authService.useSecureCookie));
    }

    @Get("me")
    @UseGuards(StaffAuthGuard)
    me(@CurrentStaff() principal: StaffPrincipal) {
        return describe(principal);
    }

    /** Requires the current password; logs out the user's other sessions. */
    @Post("password")
    @HttpCode(204)
    @UseGuards(StaffAuthGuard)
    async changePassword(
        @CurrentStaff() principal: StaffPrincipal,
        @Body(new JoiValidationPipe(changePasswordSchema)) body: ChangePasswordRequest,
    ): Promise<void> {
        await this.authService.changeOwnPassword(principal, body.currentPassword, body.newPassword);
    }
}
