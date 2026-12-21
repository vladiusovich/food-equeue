import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { JoiValidationPipe } from "@/shared";
import { StaffAuthService } from "./services/staff-auth.service";
import { StaffAuthGuard } from "./guards/staff-auth.guard";
import { CurrentStaff } from "./decorators/staff-auth.decorators";
import { StaffPrincipal } from "./access/staff-principal";
import { STAFF_SESSION_COOKIE, staffSessionCookieOptions } from "./cookies/staff-session.cookie";
import { LoginDto, loginSchema } from "./dto/login.dto";
import { ChangePasswordDto, changePasswordSchema } from "./dto/change-password.dto";
import { toStaffMeDto } from "./dto/staff-me.dto";

@Controller("staff/auth")
export class StaffAuthController {
    constructor(private readonly authService: StaffAuthService) {}

    /** Sets the HttpOnly session cookie. The only staff route that works without a session. */
    @Post("login")
    @HttpCode(200)
    async login(@Body(new JoiValidationPipe(loginSchema)) body: LoginDto, @Res({ passthrough: true }) res: Response) {
        const result = await this.authService.login(body.login, body.password);

        if (!result) {
            throw new UnauthorizedException({ reason: "invalid_credentials", message: "Wrong login or password" });
        }

        res.cookie(
            STAFF_SESSION_COOKIE,
            result.token,
            staffSessionCookieOptions(this.authService.useSecureCookie, this.authService.sessionTtlMs),
        );

        return toStaffMeDto(result.principal);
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
        return toStaffMeDto(principal);
    }

    /** Requires the current password; logs out the user's other sessions. */
    @Post("password")
    @HttpCode(204)
    @UseGuards(StaffAuthGuard)
    async changePassword(
        @CurrentStaff() principal: StaffPrincipal,
        @Body(new JoiValidationPipe(changePasswordSchema)) body: ChangePasswordDto,
    ): Promise<void> {
        await this.authService.changeOwnPassword(principal, body.currentPassword, body.newPassword);
    }
}
