import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { ExecutionTimeService } from "../services/execution-time.service";
import { CustomersGateway } from "@/modules/customer/notifications/gateways/customers.gateway";

@Injectable()
export class OrderCreatedListener {
    constructor (
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,

        @Inject(CustomersGateway)
        private eventsGateway: CustomersGateway,

        @Inject(ExecutionTimeService)
        private readonly executionTimeService: ExecutionTimeService,
    ) {}

    // TODO: reimplement
    @OnEvent("order.updated")
    async handleOrderCreatedEvent () {
        this.logger.info(`Calculate order execution time`);

        const expirationTime = await this.executionTimeService.getAverage();

        this.eventsGateway.server.emit("customer.orders.executionTimeChanged", expirationTime);
    }
}
