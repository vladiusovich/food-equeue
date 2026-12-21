import { Controller, Get, UseGuards } from "@nestjs/common";
import { CustomerOrderService } from "./services/customer-order.service";
import { CustomerOrderDto } from "./dto/customer-order.dto";
import { CustomerSessionGuard } from "@/modules/customer/session/guards/customer-session.guard";
import { CustomerSession } from "@/modules/customer/session/decorators/customer-session.decorator";
import { CustomerSession as CustomerSessionData } from "@/modules/customer/session/types/customer-session.types";

@Controller("customer")
@UseGuards(CustomerSessionGuard)
export class CustomerOrderController {
    constructor(private readonly customerOrderService: CustomerOrderService) {}

    /** The order this browser scanned. The order comes from the session, not from the request. */
    @Get("order")
    async getOrder(@CustomerSession() session: CustomerSessionData): Promise<CustomerOrderDto> {
        return this.customerOrderService.getOrder(session.orderId);
    }
}
