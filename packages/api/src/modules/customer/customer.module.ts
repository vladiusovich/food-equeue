import { Module } from "@nestjs/common";
import { CustomerSessionModule } from "./session/customer-session.module";
import { CustomerOrderModule } from "./order/customer-order.module";
import { CustomerQueueModule } from "./queue/customer-queue.module";
import { CustomerBranchModule } from "./branch/customer-branch.module";
import { CustomerNotificationsModule } from "./notifications/customer-notifications.module";

/** Everything a customer reaches with the receipt session (cookie `eq_session`). */
@Module({
    imports: [
        CustomerSessionModule,
        CustomerOrderModule,
        CustomerQueueModule,
        CustomerBranchModule,
        CustomerNotificationsModule,
    ],
})
export class CustomerModule {}
