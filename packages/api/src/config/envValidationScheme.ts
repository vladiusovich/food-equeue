import Joi from "joi";

// The old flow pointed QR codes at <web>/authorize; fail fast on a stale .env.
const clientAppUrl = Joi.string()
    .uri({ scheme: ["http", "https"] })
    .pattern(/\/authorize\/?$/, { invert: true })
    .messages({ "string.pattern.invert.base": "{{#label}} must be the web app base URL, without /authorize" });

const envValidationScheme = Joi.object({
    PORT: Joi.number().default(3000),
    IS_DEV: Joi.boolean(),
    IS_LOCAL_NETWORK_DEPLOY: Joi.boolean(),
    // Public base URL of the web app (no path), e.g. https://eq.example.com. The web server
    // must proxy /api/* to this API: receipt links are <CLIENT_APP_URL>/api/r/<token>.
    CLIENT_APP_URL: clientAppUrl.required(),
    CLIENT_APP_LOCAL_NETWORK_URL: clientAppUrl.required(),
    // How long a delivered/cancelled order stays visible to the customer
    CUSTOMER_SESSION_GRACE_HOURS: Joi.number().min(0).default(3),

    DB_HOST: Joi.string().required(),
    DB_PORT: Joi.number().required().default(5432),
    DB_USER: Joi.string().required(),
    DB_PASSWORD: Joi.string().required(),
    DB_NAME: Joi.string().required(),
});

export default envValidationScheme;
