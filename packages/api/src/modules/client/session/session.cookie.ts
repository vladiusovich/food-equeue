import type { CookieOptions } from "express";

export const SESSION_COOKIE = "eq_session";

// The cookie only says which receipt this browser scanned; whether that still grants
// access is decided on every request by the order's state (see CustomerSessionService).
const SESSION_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const sessionCookieOptions = (secure: boolean): CookieOptions => ({
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
});

/** Reads one cookie from a raw `Cookie` header (HTTP requests and socket.io handshakes alike). */
export const readCookie = (header: string | undefined, name: string): string | undefined => {
    if (!header) {
        return undefined;
    }

    for (const part of header.split(";")) {
        const separator = part.indexOf("=");

        if (separator === -1 || part.slice(0, separator).trim() !== name) {
            continue;
        }

        const value = part.slice(separator + 1).trim();

        try {
            return decodeURIComponent(value);
        } catch {
            return undefined;
        }
    }

    return undefined;
};
