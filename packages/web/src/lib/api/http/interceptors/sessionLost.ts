import type { IHttpClientInterceptor } from "$lib/api/http/httpClient/IHttpClient";

/** Why the API refused the session: no/unknown cookie, or the order is closed. */
export type SessionLostReason = "not_found" | "expired";

export const isUnauthorized = (error: unknown): boolean => (error as any)?.response?.status === 401;

/** Reports a 401 from any customer endpoint; the session is gone and the app must forget it. */
export const createSessionLostInterceptor = (onSessionLost: (reason: SessionLostReason) => void): IHttpClientInterceptor => ({
    onError: (error: unknown) => {
        if (isUnauthorized(error)) {
            const reason = (error as any)?.response?.data?.reason;

            onSessionLost(reason === "expired" ? "expired" : "not_found");
        }

        return Promise.reject(error);
    },
});
