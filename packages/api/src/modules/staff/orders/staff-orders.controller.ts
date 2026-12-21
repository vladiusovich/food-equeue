import { Body, Controller, Get, Post, Put, Query } from "@nestjs/common";
import { OrdersStaffService } from "./staff-orders.service";
import CreateOrderRequest, { createOrderSchema } from "./models/requests/create-order.request";
import UpdateOrderRequest, { updateOrderSchema } from "./models/requests/update-order.request";
import FindOrderRequest, { findOrderSchema } from "./models/requests/find-order.request";
import { JoiValidationPipe } from "src/modules/shared/pipes/joi-validation.pipe";
import { CurrentStaff, RequirePermissions, StaffAuth } from "../auth/staff-auth.decorators";
import { StaffPrincipal } from "../auth/staff-principal";

/** Orders of the user's branch (every branch for global roles). */
@Controller("staff")
@StaffAuth("orders.read")
export class OrdersStaffController {
    constructor(private readonly ordersService: OrdersStaffService) {}

    @Get("/orders")
    async find(@CurrentStaff() actor: StaffPrincipal, @Query(new JoiValidationPipe(findOrderSchema)) request: FindOrderRequest) {
        return await this.ordersService.find(actor, request);
    }

    @Post("/orders")
    @RequirePermissions("orders.write")
    async create(@CurrentStaff() actor: StaffPrincipal, @Body(new JoiValidationPipe(createOrderSchema)) order: CreateOrderRequest) {
        return await this.ordersService.create(actor, order);
    }

    @Put("/orders")
    @RequirePermissions("orders.write")
    async update(@CurrentStaff() actor: StaffPrincipal, @Body(new JoiValidationPipe(updateOrderSchema)) order: UpdateOrderRequest) {
        return await this.ordersService.update(actor, order);
    }
}
