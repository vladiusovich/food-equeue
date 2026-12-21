import { ConfigService } from "@nestjs/config";

/**
 * Public base URL where customers open the web app (no trailing slash). Used for the
 * link printed on the receipt and to decide whether the session cookie is `Secure`.
 * The web server proxies `/api/*` to this API, so receipt links and the session cookie
 * share one origin with the app.
 */
export const resolveCustomerAppUrl = (configService: ConfigService): string => {
    const url = configService.get<string>("CUSTOMER_APP_URL");

    if (!url) {
        throw new Error("CUSTOMER_APP_URL is not defined.");
    }

    return url.replace(/\/+$/, "");
};

/** The link printed on the receipt as a QR code. */
export const buildReceiptUrl = (customerAppUrl: string, claimToken: string): string =>
    `${customerAppUrl}/api/r/${encodeURIComponent(claimToken)}`;
