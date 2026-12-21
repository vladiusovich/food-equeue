import { Body, Controller, Get, Post, Put, Query } from "@nestjs/common";
import { StaffOrdersService } from "./services/staff-orders.service";
import { CreateOrderDto, createOrderSchema } from "./dto/create-order.dto";
import { UpdateOrderDto, updateOrderSchema } from "./dto/update-order.dto";
import { FindOrdersDto, findOrdersSchema } from "./dto/find-orders.dto";
import { JoiValidationPipe } from "@/shared";
import { CurrentStaff, RequirePermissions, StaffAuth } from "@/modules/staff/auth/decorators/staff-auth.decorators";
import { StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";

/** Orders of the user's branch (every branch for global roles). */
@Controller("staff")
@StaffAuth("orders.read")
export class StaffOrdersController {
    constructor(private readonly ordersService: StaffOrdersService) {}

    @Get("/orders")
    async find(@CurrentStaff() actor: StaffPrincipal, @Query(new JoiValidationPipe(findOrdersSchema)) request: FindOrdersDto) {
        return await this.ordersService.find(actor, request);
    }

    @Post("/orders")
    @RequirePermissions("orders.write")
    async create(@CurrentStaff() actor: StaffPrincipal, @Body(new JoiValidationPipe(createOrderSchema)) order: CreateOrderDto) {
        return await this.ordersService.create(actor, order);
    }

    @Put("/orders")
    @RequirePermissions("orders.write")
    async update(@CurrentStaff() actor: StaffPrincipal, @Body(new JoiValidationPipe(updateOrderSchema)) order: UpdateOrderDto) {
        return await this.ordersService.update(actor, order);
    }
}
