import Joi from "joi";
import { PASSWORD_MAX_LENGTH } from "../credentials/password";

export interface LoginDto {
    login: string;
    password: string;
}

export const loginSchema = Joi.object<LoginDto>({
    login: Joi.string().max(64).required(),
    password: Joi.string().max(PASSWORD_MAX_LENGTH).required(),
});
