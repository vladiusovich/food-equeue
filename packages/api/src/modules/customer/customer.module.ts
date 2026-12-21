import { Module } from "@nestjs/common";
import { CustomerSessionModule } from "./session/customer-session.module";
import { CustomerOrderModule } from "./order/customer-order.module";
import { CustomerQueueModule } from "./queue/customer-queue.module";
import { CustomerNotificationsModule } from "./notifications/customer-notifications.module";

@Module({
    imports: [
        CustomerSessionModule,
        CustomerOrderModule,
        CustomerQueueModule,
        CustomerNotificationsModule,
    ],
})
export class CustomerModule {}
