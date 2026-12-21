import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "@/shared";
import { CustomerSessionService } from "./services/customer-session.service";
import { CustomerSessionGuard } from "./guards/customer-session.guard";
import { ReceiptController } from "./receipt.controller";

@Module({
    imports: [TypeOrmModule.forFeature([Order])],
    controllers: [ReceiptController],
    providers: [CustomerSessionService, CustomerSessionGuard],
    exports: [CustomerSessionService, CustomerSessionGuard],
})
export class CustomerSessionModule {}
