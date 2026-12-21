import { Controller, HttpCode, ParseIntPipe, Post, Query } from "@nestjs/common";
import { ReceiptQrService } from "./services/receipt-qr.service";
import { CurrentStaff, StaffAuth } from "@/modules/staff/auth/decorators/staff-auth.decorators";
import { StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";

@Controller("staff/orders/qr-code")
@StaffAuth("orders.write")
export class StaffReceiptsController {
    constructor(private readonly receiptQrService: ReceiptQrService) {}

    /**
     * Issues a new receipt token: the previously printed QR stops working. POST, not GET:
     * it changes state, so a link or a prefetch must not be able to trigger it.
     * Returns the link and the QR as a data URL (`<img src>`), for printing.
     */
    @Post("")
    @HttpCode(200)
    async reissue(@CurrentStaff() actor: StaffPrincipal, @Query("orderId", ParseIntPipe) orderId: number) {
        const receiptQr = await this.receiptQrService.reissueReceiptQr(actor, orderId);

        return { orderId, ...receiptQr };
    }
}
