import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "@/shared";
import { CustomerOrderService } from "./services/customer-order.service";
import { CustomerOrderController } from "./customer-order.controller";
import { CustomerSessionModule } from "@/modules/customer/session/customer-session.module";

@Module({
    imports: [TypeOrmModule.forFeature([Order]), CustomerSessionModule],
    controllers: [CustomerOrderController],
    providers: [CustomerOrderService],
})
export class CustomerOrderModule {}
