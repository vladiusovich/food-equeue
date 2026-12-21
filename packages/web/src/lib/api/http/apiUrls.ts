// The API is served from the app's own origin: nginx (prod) and the vite dev server
// proxy /api/* and /socket.io/* to it. Same origin is what lets the browser send the
// HttpOnly session cookie set by the receipt link, so no API URL is configured here.
const apiUrls = {
    foodServer: "/api",
    customersSocketNamespace: "/customers",
} as const;

export default apiUrls;
