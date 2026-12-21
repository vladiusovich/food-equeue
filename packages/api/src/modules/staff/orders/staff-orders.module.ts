import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { StaffOrdersController } from "./staff-orders.controller";
import { StaffOrdersService } from "./services/staff-orders.service";
import { Order, Customer, Product, Branch } from "@/shared";
import { StaffAuthModule } from "@/modules/staff/auth/staff-auth.module";

@Module({
    imports: [StaffAuthModule, TypeOrmModule.forFeature([Order, Product, Customer, Branch])],
    controllers: [StaffOrdersController],
    providers: [StaffOrdersService],
    exports: [StaffOrdersService],
})
export class StaffOrdersModule {}
