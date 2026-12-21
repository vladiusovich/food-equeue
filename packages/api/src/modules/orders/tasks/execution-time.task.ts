import { Inject, Injectable } from "@nestjs/common";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ExecutionTimeService } from "../services/execution-time.service";
import { CustomersGateway } from "@/modules/customer/notifications/gateways/customers.gateway";

@Injectable()
export class ExecutionTimeTask {
    constructor(
        @Inject(ExecutionTimeService)
        private readonly executionTimeService: ExecutionTimeService,

        @Inject(CustomersGateway)
        private eventsGateway: CustomersGateway,
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    // TODO: reimplement
    @Cron(CronExpression.EVERY_10_SECONDS)
    async calculateExecutionTime() {
        const executionTime = await this.executionTimeService.getAverage();

        this.eventsGateway.server.emit("customer.orders.executionTimeChanged", executionTime);
    }
}
