import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order, Product, Customer } from "@/shared";
import { StaffProductsController } from "./staff-products.controller";
import { StaffProductsService } from "./services/staff-products.service";
import { StaffAuthModule } from "@/modules/staff/auth/staff-auth.module";

@Module({
    imports: [
        StaffAuthModule,
        TypeOrmModule.forFeature([Order, Product, Customer]),
    ],
    controllers: [StaffProductsController],
    providers: [StaffProductsService],
})
export class StaffProductsModule {}
