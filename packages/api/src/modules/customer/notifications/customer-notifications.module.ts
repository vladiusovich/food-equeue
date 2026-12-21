import { Module } from "@nestjs/common";
import { OrdersModule } from "@/modules/orders/orders.module";
import { CustomerSessionModule } from "@/modules/customer/session/customer-session.module";
import { CustomersGateway } from "./gateways/customers.gateway";
import { CustomerOrdersListener } from "./listeners/customer-orders.listener";

@Module({
    imports: [OrdersModule, CustomerSessionModule],
    providers: [CustomersGateway, CustomerOrdersListener],
})
export class CustomerNotificationsModule {}
