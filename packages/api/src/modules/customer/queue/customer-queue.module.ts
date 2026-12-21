import { Module } from "@nestjs/common";
import { OrdersModule } from "@/modules/orders/orders.module";
import { CustomerSessionModule } from "@/modules/customer/session/customer-session.module";
import { CustomerQueueController } from "./customer-queue.controller";

@Module({
    imports: [OrdersModule, CustomerSessionModule],
    controllers: [CustomerQueueController],
})
export class CustomerQueueModule {}
