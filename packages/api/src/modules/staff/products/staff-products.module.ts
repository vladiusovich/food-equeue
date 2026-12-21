import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order, Product, Customer } from "src/modules/shared";
import { StaffProductsController } from "./staff-products.controller";
import { StaffProductsService } from "./staff-products.service";
import { StaffAuthModule } from "../auth/staff-auth.module";

@Module({
    imports: [
        StaffAuthModule,
        TypeOrmModule.forFeature([Order, Product, Customer]),
    ],
    controllers: [StaffProductsController],
    providers: [StaffProductsService],
})
export class StaffProductsModule {}
