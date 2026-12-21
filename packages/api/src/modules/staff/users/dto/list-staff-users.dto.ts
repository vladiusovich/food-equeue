import Joi from "joi";

export interface ListStaffUsersDto {
    /** Global roles only; branch-scoped users always get their own branch. */
    branchId?: number;
}

export const listStaffUsersSchema = Joi.object<ListStaffUsersDto>({
    branchId: Joi.number().integer().positive(),
});
