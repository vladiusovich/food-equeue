import { Controller, Delete, Get, HttpCode, Inject, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { CustomerSessionService } from "./services/customer-session.service";
import { SESSION_COOKIE, sessionCookieOptions } from "./cookies/customer-session.cookie";

@Controller()
export class ReceiptController {
    constructor(
        private readonly sessionService: CustomerSessionService,
        @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
    ) {}

    /**
     * Target of the receipt QR code. Reusable on purpose: the camera app, messenger
     * link previews and a second phone all open the same link.
     */
    @Get("r/:token")
    async claim(@Param("token") token: string, @Res() res: Response): Promise<void> {
        const resolution = await this.sessionService.resolve(token);

        // The token is in the path: keep it out of caches and out of Referer headers.
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Referrer-Policy", "no-referrer");

        // Relative redirects: the request came through the web app's proxy, so the browser
        // stays on whatever host it used (localhost or LAN IP), whatever CUSTOMER_APP_URL says.
        if (resolution.state !== "active") {
            this.logger.info(`Receipt claim rejected: ${resolution.state}`);
            res.redirect(302, `/scan-error?reason=${resolution.state}`);
            return;
        }

        this.logger.info(`Receipt claimed for order ${resolution.session.orderId}`);
        res.cookie(SESSION_COOKIE, token, sessionCookieOptions(this.sessionService.useSecureCookie));
        res.redirect(302, "/order");
    }

    @Delete("customer/session")
    @HttpCode(204)
    logout(@Res({ passthrough: true }) res: Response): void {
        const options = sessionCookieOptions(this.sessionService.useSecureCookie);

        // In Express 4, maxAge in clearCookie overrides the past expiry and keeps the cookie alive
        delete options.maxAge;
        res.clearCookie(SESSION_COOKIE, options);
    }
}
