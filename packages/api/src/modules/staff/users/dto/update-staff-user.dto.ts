import Joi from "joi";
import { StaffRole } from "@/modules/staff/auth/access/roles";
import { staffUserFields } from "./staff-user-fields";

export interface UpdateStaffUserDto {
    name?: string;
    role?: StaffRole;
    /** Moves the user to another branch (null: no branch, global roles only). */
    branchId?: number | null;
    /** Sets a new password (a reset by a manager/admin); logs the user out everywhere. */
    password?: string;
    isActive?: boolean;
}

export const updateStaffUserSchema = Joi.object<UpdateStaffUserDto>({
    name: staffUserFields.name,
    role: staffUserFields.role,
    branchId: staffUserFields.branchId,
    password: staffUserFields.password,
    isActive: Joi.boolean(),
}).min(1);
