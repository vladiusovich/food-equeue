import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ExecutionTimeService } from "./services/execution-time.service";
import { ExecutionTimeTask } from "./tasks/execution-time.task";
import { Order } from "@/shared";
import { CustomerNotificationsModule } from "@/modules/customer/notifications/customer-notifications.module";

@Module({
    imports: [
        TypeOrmModule.forFeature([Order]),
        CustomerNotificationsModule,
    ],
    providers: [ExecutionTimeService, ExecutionTimeTask],
})
export class OrdersModule {}
