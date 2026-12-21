import Joi from "joi";

export default class CreateOrderRequest {
    customerId?: number;
    products: number[];
    /** Required for global roles; branch-scoped users may omit it (their own branch is used). */
    branchId?: number;
}

export const createOrderSchema = Joi.object<CreateOrderRequest>({
    customerId: Joi.number().integer().positive(),
    products: Joi.array().items(Joi.number().integer().positive()).default([]),
    branchId: Joi.number().integer().positive(),
});
