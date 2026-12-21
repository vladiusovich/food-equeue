import { Controller, Get, UseGuards } from "@nestjs/common";
import { CustomerQueueService } from "./services/customer-queue.service";
import { QueueStatus } from "@/shared";
import { CustomerSessionGuard } from "@/modules/customer/session/guards/customer-session.guard";

@Controller("orders")
@UseGuards(CustomerSessionGuard)
export class CustomerQueueController {
    constructor(private readonly ordersService: CustomerQueueService) {}

    /** Queue overview (order numbers in progress / ready) for the customer's screen. */
    @Get("")
    async getOrdersStatus(): Promise<QueueStatus> {
        return this.ordersService.getOrdersStatus();
    }
}
