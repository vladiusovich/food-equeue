import Joi from "joi";
import { StaffRole } from "@/modules/staff/auth/access/roles";
import { staffUserFields } from "./staff-user-fields";

export interface CreateStaffUserDto {
    login: string;
    name: string;
    password: string;
    role: StaffRole;
    branchId?: number | null;
}

export const createStaffUserSchema = Joi.object<CreateStaffUserDto>({
    login: staffUserFields.login.required(),
    name: staffUserFields.name.required(),
    password: staffUserFields.password.required(),
    role: staffUserFields.role.required(),
    branchId: staffUserFields.branchId,
});
