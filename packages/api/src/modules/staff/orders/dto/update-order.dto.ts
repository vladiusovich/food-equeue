import Joi from "joi";
import { StatusType } from "@/shared";
import { ORDER_STATUSES } from "@/shared";

export class UpdateOrderDto {
    id: number;
    products?: number[];
    status?: StatusType;
}

export const updateOrderSchema = Joi.object<UpdateOrderDto>({
    id: Joi.number().integer().positive().required(),
    products: Joi.array().items(Joi.number().integer().positive()),
    status: Joi.string().valid(...ORDER_STATUSES),
});
