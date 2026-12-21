import { Controller, Get, UseGuards } from "@nestjs/common";
import { QueueStatus } from "@/shared";
import { OrdersQueueService } from "@/modules/orders/services/orders-queue.service";
import { CustomerSessionGuard } from "@/modules/customer/session/guards/customer-session.guard";
import { CustomerSession } from "@/modules/customer/session/decorators/customer-session.decorator";
import { CustomerSession as CustomerSessionData } from "@/modules/customer/session/types/customer-session.types";

@Controller("orders")
@UseGuards(CustomerSessionGuard)
export class CustomerQueueController {
    constructor(private readonly ordersQueueService: OrdersQueueService) {}

    /** Queue overview (order numbers in progress / ready) of the customer's branch. */
    @Get("")
    async getQueueStatus(@CustomerSession() session: CustomerSessionData): Promise<QueueStatus> {
        return this.ordersQueueService.getQueueStatus(session.branchId);
    }
}
