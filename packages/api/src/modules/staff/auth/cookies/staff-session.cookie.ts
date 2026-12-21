import type { CookieOptions } from "express";

export const STAFF_SESSION_COOKIE = "eq_staff_session";

/**
 * SameSite=Strict: the browser never sends the staff cookie on requests started by another
 * site (links, forms, images), which is what protects the state-changing staff endpoints
 * from CSRF. The cost: opening the staff app from a link elsewhere shows it logged out
 * until the first same-site navigation, acceptable for an internal tool.
 */
export const staffSessionCookieOptions = (secure: boolean, maxAgeMs?: number): CookieOptions => ({
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/",
    ...(maxAgeMs === undefined ? {} : { maxAge: maxAgeMs }),
});
