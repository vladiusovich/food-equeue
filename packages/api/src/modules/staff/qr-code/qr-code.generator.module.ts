import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { QrCodeService } from "./qr-code.service";
import { QrCodeOrderService } from "./qr-code.order.service";
import { QrCodeOrderController } from "./qr-code.order.controller";
import { Order } from "src/modules/shared";
import { StaffAuthModule } from "../auth/staff-auth.module";

@Module({
    imports: [StaffAuthModule, TypeOrmModule.forFeature([Order])],
    controllers: [QrCodeOrderController],
    providers: [QrCodeService, QrCodeOrderService],
})
export class QCodeModule {}
