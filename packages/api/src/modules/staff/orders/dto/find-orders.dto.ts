import Joi from "joi";
import { StatusType } from "@/shared";
import { ORDER_STATUSES } from "@/shared";

export class FindOrdersDto {
    id?: number;
    status?: StatusType;
    /** Global roles only; branch-scoped users always get their own branch. */
    branchId?: number;
}

export const findOrdersSchema = Joi.object<FindOrdersDto>({
    id: Joi.number().integer().positive(),
    status: Joi.string().valid(...ORDER_STATUSES),
    branchId: Joi.number().integer().positive(),
});
