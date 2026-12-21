import Joi from "joi";

// The old flow pointed QR codes at <web>/authorize; fail fast on a stale value.
const customerAppUrl = Joi.string()
    .uri({ scheme: ["http", "https"] })
    .pattern(/\/authorize\/?$/, { invert: true })
    .messages({ "string.pattern.invert.base": "{{#label}} must be the web app base URL, without /authorize" });

const envValidationScheme = Joi.object({
    PORT: Joi.number().default(3000),
    // Upserts demo branches/products/orders (fixed ids!) on startup. Dev databases only.
    SEED_DEMO_DATA: Joi.boolean().default(false),
    // Public base URL where customers open the web app (no path), e.g. https://eq.example.com.
    // The web server must proxy /api/* to this API: receipt links are <CUSTOMER_APP_URL>/api/r/<token>.
    // For a phone on the LAN, point it at that address instead.
    CUSTOMER_APP_URL: customerAppUrl.required(),
    // How long a delivered/cancelled order stays visible to the customer
    CUSTOMER_SESSION_GRACE_HOURS: Joi.number().min(0).default(3),
    // How long a staff login lasts (an absolute limit: log in again after it)
    STAFF_SESSION_TTL_HOURS: Joi.number().positive().default(12),

    DB_HOST: Joi.string().required(),
    DB_PORT: Joi.number().required().default(5432),
    DB_USER: Joi.string().required(),
    DB_PASSWORD: Joi.string().required(),
    DB_NAME: Joi.string().required(),
});

export default envValidationScheme;
