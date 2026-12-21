import Joi from "joi";
import { LOGIN_PATTERN, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, STAFF_ROLES } from "@/modules/staff/auth";

/** Field rules shared by the create and update schemas. */
export const staffUserFields = {
    login: Joi.string().trim().lowercase().pattern(LOGIN_PATTERN).messages({
        "string.pattern.base": "login: 3-64 characters, latin letters, digits, '.', '_' or '-'",
    }),
    name: Joi.string().trim().min(1).max(128),
    password: Joi.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
    role: Joi.string().valid(...STAFF_ROLES),
    branchId: Joi.number().integer().positive().allow(null),
};
