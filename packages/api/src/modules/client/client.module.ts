import { Module } from "@nestjs/common";
import { CustomerSessionModule } from "./session/customer-session.module";
import { CustomersModule } from "./customers/customers.module";
import { OrdersModule } from "./orders/orders.module";
import { CustomerNotificationsModule } from "./notifications/customer-notifications.module";

@Module({
    imports: [
        CustomerSessionModule,
        CustomersModule,
        OrdersModule,
        CustomerNotificationsModule,
    ],
})
export class ClientModule {}
