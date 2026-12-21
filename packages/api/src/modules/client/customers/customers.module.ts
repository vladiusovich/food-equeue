import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "src/modules/shared";
import { CustomerOrderService } from "./customer.order.service";
import { CustomerController } from "./customer.controller";
import { CustomerSessionModule } from "../session/customer-session.module";

@Module({
    imports: [TypeOrmModule.forFeature([Order]), CustomerSessionModule],
    controllers: [CustomerController],
    providers: [CustomerOrderService],
})
export class CustomersModule {}
