import Joi from "joi";
import { StatusType } from "src/modules/shared";
import { ORDER_STATUSES } from "./order-statuses";

export default class FindOrderRequest {
    id?: number;
    status?: StatusType;
    /** Global roles only; branch-scoped users always get their own branch. */
    branchId?: number;
}

export const findOrderSchema = Joi.object<FindOrderRequest>({
    id: Joi.number().integer().positive(),
    status: Joi.string().valid(...ORDER_STATUSES),
    branchId: Joi.number().integer().positive(),
});
