export const createRoute = (segments: (string | number)[]): string =>
    segments.join(":");

export const ROOMS = {
    BRANCH: "branch",
    // Every socket of one staff user, to drop them when their access changes
    STAFF_USER: "staff-user",
} as const;
