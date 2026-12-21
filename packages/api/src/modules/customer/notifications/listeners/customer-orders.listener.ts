import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { createRoute, ExecutionTimeChangedEvent, ORDER_EVENTS, OrderChangedEvent } from "@/shared";
import { OrdersQueueService } from "@/modules/orders/services/orders-queue.service";
import { CustomersGateway } from "../gateways/customers.gateway";
import { ROOMS, CUSTOMER_EVENTS } from "../constants/customer-socket.constants";

/** Turns order events into pushes to the customers of the affected branch. */
@Injectable()
export class CustomerOrdersListener {
    constructor(
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,

        private readonly eventsGateway: CustomersGateway,
        private readonly ordersQueueService: OrdersQueueService,
    ) {}

    @OnEvent(ORDER_EVENTS.CREATED)
    @OnEvent(ORDER_EVENTS.UPDATED)
    async handleOrderChanged(event: OrderChangedEvent): Promise<void> {
        this.logger.info(`Order ${event.orderId} changed — pushing the queue of branch ${event.branchId} to customers`);
        const queueStatus = await this.ordersQueueService.getQueueStatus(event.branchId);

        this.branchRoom(event.branchId).emit(CUSTOMER_EVENTS.ORDERS_UPDATED, queueStatus);
    }

    @OnEvent(ORDER_EVENTS.EXECUTION_TIME_CHANGED)
    handleExecutionTimeChanged(event: ExecutionTimeChangedEvent): void {
        this.branchRoom(event.branchId).emit(CUSTOMER_EVENTS.ORDERS_EXECUTION_TIME_CHANGED, event.minutes);
    }

    private branchRoom(branchId: number) {
        return this.eventsGateway.server.to(createRoute([ROOMS.BRANCH, branchId]));
    }
}
