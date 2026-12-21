import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "@/shared";
import { StaffGateway } from "./gateways/staff.gateway";
import { StaffAuthModule } from "@/modules/staff/auth/staff-auth.module";
import { StaffOrdersInfoService } from "./services/staff-orders-info.service";
import { StaffOrdersListener } from "./listeners/staff-orders.listener";

@Module({
    imports: [StaffAuthModule, TypeOrmModule.forFeature([Order])],
    providers: [StaffGateway, StaffOrdersInfoService, StaffOrdersListener],
    exports: [StaffGateway],
})
export class StaffNotificationsModule {}
