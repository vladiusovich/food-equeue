export const ROOMS = {
    BRANCH: "branch",
    // Every socket of one staff user, to drop them when their access changes
    STAFF_USER: "staff-user",
} as const;

export const STAFF_EVENTS = {
    USER_JOIN: "staff.user.join",
    ORDERS_UPDATED: "staff.orders.updated",
    ORDERS_EXECUTION_TIME_CHANGED: "staff.orders.executionTimeChanged",
} as const;
