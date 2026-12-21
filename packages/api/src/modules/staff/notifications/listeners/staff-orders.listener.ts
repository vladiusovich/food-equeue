import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { createRoute, ORDER_EVENTS, OrderChangedEvent } from "@/shared";
import { OrdersQueueService } from "@/modules/orders/services/orders-queue.service";
import { StaffGateway } from "../gateways/staff.gateway";
import { ROOMS, STAFF_EVENTS } from "../constants/staff-socket.constants";

/** Turns order events into pushes to the staff watching the affected branch. */
@Injectable()
export class StaffOrdersListener {
    constructor(
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,

        private readonly eventsGateway: StaffGateway,
        private readonly ordersQueueService: OrdersQueueService,
    ) {}

    @OnEvent(ORDER_EVENTS.CREATED)
    @OnEvent(ORDER_EVENTS.UPDATED)
    async handleOrderChanged(event: OrderChangedEvent): Promise<void> {
        this.logger.info(`Order ${event.orderId} changed — pushing branch ${event.branchId} orders to staff`);
        const orders = await this.ordersQueueService.getBranchOrders(event.branchId);

        this.eventsGateway.server.to(createRoute([ROOMS.BRANCH, event.branchId])).emit(STAFF_EVENTS.ORDERS_UPDATED, orders);
    }
}
