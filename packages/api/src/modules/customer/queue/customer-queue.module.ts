import { Module } from "@nestjs/common";
import { CustomerQueueController } from "./customer-queue.controller";
import { CustomerQueueService } from "./services/customer-queue.service";
import { Order } from "@/shared";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CustomerSessionModule } from "@/modules/customer/session/customer-session.module";

@Module({
    imports: [TypeOrmModule.forFeature([Order]), CustomerSessionModule],
    controllers: [CustomerQueueController],
    providers: [CustomerQueueService],
    exports: [TypeOrmModule],
})
export class CustomerQueueModule {}
