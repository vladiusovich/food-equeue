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
