export const STAFF_ACCESS_EVENTS = {
    /** A staff user's sessions were revoked or their role / branch changed. */
    ACCESS_CHANGED: "staff.access.changed",
} as const;

/**
 * Which staff sockets must be dropped (they reconnect and are re-authorized):
 * - `sessionId`: only that session's sockets (logout);
 * - `exceptSessionId`: all of the user's sockets but that session's (own password change);
 * - neither: all of the user's sockets.
 */
export interface StaffAccessChangedEvent {
    userId: number;
    sessionId?: number;
    exceptSessionId?: number;
}
