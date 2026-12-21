import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Order } from "@/shared";
import { ORDER_EVENTS } from "@/shared";
import { StaffGateway } from "../gateways/staff.gateway";
import { StaffOrdersInfoService } from "../services/staff-orders-info.service";
import { createRoute, ROOMS } from "../utils/rooms.routing";
import { STAFF_EVENTS } from "../constants/staff-socket.constants";

@Injectable()
export class StaffOrdersListener {
    constructor(
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,

        private readonly eventsGateway: StaffGateway,
        private readonly ordersInfoService: StaffOrdersInfoService,
    ) {}

    @OnEvent(ORDER_EVENTS.UPDATED)
    async handleOrderUpdated(event: Order): Promise<void> {
        this.logger.info(`Order ${event.id} updated — pushing to staff`);
        const ordersStatus = await this.ordersInfoService.getBranchOrders(event.branch.id);
        this.eventsGateway.server
            .to(createRoute([ROOMS.BRANCH, event.branch.id]))
            .emit(STAFF_EVENTS.ORDERS_UPDATED, ordersStatus);
    }

    @OnEvent(ORDER_EVENTS.CREATED)
    async handleOrderCreated(event: Order): Promise<void> {
        this.logger.info(`Order ${event.id} created — pushing to staff`);
        const ordersStatus = await this.ordersInfoService.getBranchOrders(event.branch.id);
        this.eventsGateway.server
            .to(createRoute([ROOMS.BRANCH, event.branch.id]))
            .emit(STAFF_EVENTS.ORDERS_UPDATED, ordersStatus);
    }
}
