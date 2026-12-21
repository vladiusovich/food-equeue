import type { Response } from "express";
import { Logger } from "winston";
import { ReceiptController } from "./receipt.controller";
import { CustomerSessionService, SessionResolution } from "./customer-session.service";
import { SESSION_COOKIE } from "./session.cookie";

describe("ReceiptController", () => {
    const sessionService = {
        resolve: jest.fn<Promise<SessionResolution>, [string]>(),
        clientAppUrl: "https://app.test",
        useSecureCookie: true,
    };
    const controller = new ReceiptController(
        sessionService as unknown as CustomerSessionService,
        { info: jest.fn() } as unknown as Logger,
    );
    const response = () =>
        ({ setHeader: jest.fn(), cookie: jest.fn(), redirect: jest.fn(), clearCookie: jest.fn() }) as unknown as jest.Mocked<Response>;

    it("sets the session cookie and redirects to the order page", async () => {
        sessionService.resolve.mockResolvedValue({ state: "active", session: { orderId: 1, branchId: 1 } });
        const res = response();

        await controller.claim("tok", res);

        expect(res.cookie).toHaveBeenCalledWith(
            SESSION_COOKIE,
            "tok",
            expect.objectContaining({ httpOnly: true, secure: true, sameSite: "lax", path: "/" }),
        );
        expect(res.redirect).toHaveBeenCalledWith(302, "https://app.test/order");
        expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    });

    it.each(["not_found", "expired"] as const)("redirects to the error page when the receipt is %s", async (state) => {
        sessionService.resolve.mockResolvedValue({ state });
        const res = response();

        await controller.claim("tok", res);

        expect(res.cookie).not.toHaveBeenCalled();
        expect(res.redirect).toHaveBeenCalledWith(302, `https://app.test/scan-error?reason=${state}`);
    });

    it("clears the cookie on logout", () => {
        const res = response();

        controller.logout(res);

        expect(res.clearCookie).toHaveBeenCalledWith(SESSION_COOKIE, expect.not.objectContaining({ maxAge: expect.anything() }));
    });
});
