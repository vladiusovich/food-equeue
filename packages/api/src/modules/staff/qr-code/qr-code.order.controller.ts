import { Controller, Get, ParseIntPipe, Query } from "@nestjs/common";
import { QrCodeOrderService } from "./qr-code.order.service";

@Controller("staff/orders/qr-code")
export class QrCodeOrderController {
    constructor(private readonly qrCodeOrderService: QrCodeOrderService) {}

    // Issues a new receipt token on every call — the previously printed QR stops working.
    @Get("")
    async getQrCode(@Query("orderId", ParseIntPipe) orderId: number) {
        const qrInfo = await this.qrCodeOrderService.reissueReceiptQr(orderId);

        return `
            <div>
                <img src="${qrInfo.qrCode}" alt="QR Code" />
                <p>Order ID: ${orderId}</p>
                ${(qrInfo.url && `<p>Url: ${qrInfo.url}</p>`) || ""}
            </div>
        `;
    }
}
