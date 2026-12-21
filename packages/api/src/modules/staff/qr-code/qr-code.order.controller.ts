import { Controller, HttpCode, ParseIntPipe, Post, Query } from "@nestjs/common";
import { QrCodeOrderService } from "./qr-code.order.service";
import { CurrentStaff, StaffAuth } from "../auth/staff-auth.decorators";
import { StaffPrincipal } from "../auth/staff-principal";

@Controller("staff/orders/qr-code")
@StaffAuth("orders.write")
export class QrCodeOrderController {
    constructor(private readonly qrCodeOrderService: QrCodeOrderService) {}

    /**
     * Issues a new receipt token: the previously printed QR stops working. POST, not GET:
     * it changes state, so a link or a prefetch must not be able to trigger it.
     * Returns the link and the QR as a data URL (`<img src>`), for printing.
     */
    @Post("")
    @HttpCode(200)
    async reissue(@CurrentStaff() actor: StaffPrincipal, @Query("orderId", ParseIntPipe) orderId: number) {
        const qrInfo = await this.qrCodeOrderService.reissueReceiptQr(actor, orderId);

        return { orderId, ...qrInfo };
    }
}
