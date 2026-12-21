import Joi from "joi";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../credentials/password";

export interface ChangePasswordDto {
    currentPassword: string;
    newPassword: string;
}

export const changePasswordSchema = Joi.object<ChangePasswordDto>({
    currentPassword: Joi.string().max(PASSWORD_MAX_LENGTH).required(),
    newPassword: Joi.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH).required(),
});
