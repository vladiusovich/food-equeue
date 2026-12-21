/** Logins are case-insensitive: stored and looked up lowercase. */
export const normalizeLogin = (login: string): string => login.trim().toLowerCase();

export const LOGIN_PATTERN = /^[a-z0-9._-]{3,64}$/;
