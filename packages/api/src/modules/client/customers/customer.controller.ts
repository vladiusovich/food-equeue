import { Controller, Get, UseGuards } from "@nestjs/common";
import { CustomerOrderService } from "./customer.order.service";
import CustomerOrderInfoResponse from "./models/customer-order-info.response";
import { CustomerSessionGuard } from "../session/customer-session.guard";
import { CustomerSession } from "../session/customer-session.decorator";
import { CustomerSession as CustomerSessionData } from "../session/customer-session.types";

@Controller("customer")
@UseGuards(CustomerSessionGuard)
export class CustomerController {
    constructor(private readonly customerOrderService: CustomerOrderService) {}

    /** The order this browser scanned. The order comes from the session, not from the request. */
    @Get("order")
    async getOrder(@CustomerSession() session: CustomerSessionData): Promise<CustomerOrderInfoResponse> {
        return this.customerOrderService.getOrder(session.orderId);
    }
}
