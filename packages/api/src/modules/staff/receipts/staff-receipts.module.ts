import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { QrCodeService } from "./services/qr-code.service";
import { ReceiptQrService } from "./services/receipt-qr.service";
import { StaffReceiptsController } from "./staff-receipts.controller";
import { Order } from "@/shared";
import { StaffAuthModule } from "@/modules/staff/auth/staff-auth.module";

@Module({
    imports: [StaffAuthModule, TypeOrmModule.forFeature([Order])],
    controllers: [StaffReceiptsController],
    providers: [QrCodeService, ReceiptQrService],
})
export class StaffReceiptsModule {}
