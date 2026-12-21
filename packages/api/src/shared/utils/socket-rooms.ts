/** A socket.io room name: segments joined with ":" (e.g. `branch:3`). */
export const createRoute = (segments: (string | number)[]): string => segments.join(":");
