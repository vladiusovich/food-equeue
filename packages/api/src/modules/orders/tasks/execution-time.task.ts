import { Inject, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Cron, CronExpression } from "@nestjs/schedule";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { Repository } from "typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Branch, ExecutionTimeChangedEvent, ORDER_EVENTS } from "@/shared";
import { ExecutionTimeService } from "../services/execution-time.service";

/**
 * Publishes every branch's execution time on a schedule, so a screen that just connected
 * gets it within seconds. Who receives it is up to the listeners (customer sockets).
 */
@Injectable()
export class ExecutionTimeTask {
    constructor(
        private readonly executionTimeService: ExecutionTimeService,
        private readonly eventEmitter: EventEmitter2,
        @InjectRepository(Branch)
        private readonly branchesRepository: Repository<Branch>,
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    @Cron(CronExpression.EVERY_10_SECONDS)
    async publishExecutionTimes(): Promise<void> {
        try {
            const branches = await this.branchesRepository.find({ select: { id: true, defaultOrderExecutionTime: true } });

            for (const branch of branches) {
                const event: ExecutionTimeChangedEvent = {
                    branchId: branch.id,
                    minutes: await this.executionTimeService.getAverage(branch),
                };

                this.eventEmitter.emit(ORDER_EVENTS.EXECUTION_TIME_CHANGED, event);
            }
        } catch (error) {
            this.logger.error(`Execution time update failed: ${error}`);
        }
    }
}
