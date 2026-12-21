import { Controller, Get, UseGuards } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { OrdersStatus } from "src/modules/shared";
import { CustomerSessionGuard } from "../session/customer-session.guard";

@Controller("orders")
@UseGuards(CustomerSessionGuard)
export class OrdersController {
    constructor(private readonly ordersService: OrdersService) {}

    /** Queue overview (order numbers in progress / ready) for the customer's screen. */
    @Get("")
    async getOrdersStatus(): Promise<OrdersStatus> {
        return this.ordersService.getOrdersStatus();
    }
}
