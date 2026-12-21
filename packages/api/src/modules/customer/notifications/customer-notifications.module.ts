import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "@/shared";
import { CustomersGateway } from "./gateways/customers.gateway";
import { CustomerOrdersService } from "./services/customer-orders.service";
import { CustomerOrdersListener } from "./listeners/customer-orders.listener";
import { CustomerSessionModule } from "@/modules/customer/session/customer-session.module";

@Module({
    imports: [TypeOrmModule.forFeature([Order]), CustomerSessionModule],
    providers: [CustomersGateway, CustomerOrdersService, CustomerOrdersListener],
    exports: [CustomersGateway],
})
export class CustomerNotificationsModule {}
