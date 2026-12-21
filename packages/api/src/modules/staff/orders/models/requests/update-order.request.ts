import Joi from "joi";
import { StatusType } from "src/modules/shared";
import { ORDER_STATUSES } from "./order-statuses";

export default class UpdateOrderRequest {
    id: number;
    products?: number[];
    status?: StatusType;
}

export const updateOrderSchema = Joi.object<UpdateOrderRequest>({
    id: Joi.number().integer().positive().required(),
    products: Joi.array().items(Joi.number().integer().positive()),
    status: Joi.string().valid(...ORDER_STATUSES),
});
