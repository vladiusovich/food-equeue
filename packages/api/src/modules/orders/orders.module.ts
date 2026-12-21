import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Branch, Order } from "@/shared";
import { OrdersQueueService } from "./services/orders-queue.service";
import { ExecutionTimeService } from "./services/execution-time.service";
import { ExecutionTimeTask } from "./tasks/execution-time.task";

/**
 * Order read models shared by the customer and staff sides (the queue of a branch, its
 * execution time). No controller and no sockets: it publishes ORDER_EVENTS, and the
 * customer / staff notification modules decide who gets what.
 */
@Module({
    imports: [TypeOrmModule.forFeature([Order, Branch])],
    providers: [OrdersQueueService, ExecutionTimeService, ExecutionTimeTask],
    exports: [OrdersQueueService, ExecutionTimeService],
})
export class OrdersModule {}
