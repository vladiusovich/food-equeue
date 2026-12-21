import { ConfigService } from "@nestjs/config";

/**
 * Public base URL of the web app (no trailing slash). The web server proxies `/api/*`
 * to this API, so receipt links and redirects share one origin with the app —
 * that is what lets the session cookie work.
 */
export const resolveClientAppUrl = (configService: ConfigService): string => {
    const isDev = configService.get<boolean>("IS_DEV", false);
    const isLocalDeploy = configService.get<boolean>("IS_LOCAL_NETWORK_DEPLOY", false);

    const url =
        isDev && isLocalDeploy
            ? configService.get<string>("CLIENT_APP_LOCAL_NETWORK_URL")
            : configService.get<string>("CLIENT_APP_URL");

    if (!url) {
        throw new Error("CLIENT_APP_URL is not defined.");
    }

    return url.replace(/\/+$/, "");
};

/** The link printed on the receipt as a QR code. */
export const buildReceiptUrl = (clientAppUrl: string, claimToken: string): string =>
    `${clientAppUrl}/api/r/${encodeURIComponent(claimToken)}`;
