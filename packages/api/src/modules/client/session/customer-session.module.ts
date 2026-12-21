import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "src/modules/shared";
import { CustomerSessionService } from "./customer-session.service";
import { CustomerSessionGuard } from "./customer-session.guard";
import { ReceiptController } from "./receipt.controller";

@Module({
    imports: [TypeOrmModule.forFeature([Order])],
    controllers: [ReceiptController],
    providers: [CustomerSessionService, CustomerSessionGuard],
    exports: [CustomerSessionService, CustomerSessionGuard],
})
export class CustomerSessionModule {}
