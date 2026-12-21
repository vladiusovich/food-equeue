import { Module } from "@nestjs/common";
import { OrdersModule } from "@/modules/orders/orders.module";
import { StaffAuthModule } from "@/modules/staff/auth/staff-auth.module";
import { StaffGateway } from "./gateways/staff.gateway";
import { StaffOrdersListener } from "./listeners/staff-orders.listener";

@Module({
    imports: [StaffAuthModule, OrdersModule],
    providers: [StaffGateway, StaffOrdersListener],
})
export class StaffNotificationsModule {}
