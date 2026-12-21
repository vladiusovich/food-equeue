import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ConfigService } from "@nestjs/config";
import { QrCodeService } from "./qr-code.service";
import { Order } from "@/shared";
import { issueClaimToken } from "@/shared";
import { buildReceiptUrl, resolveCustomerAppUrl } from "@/config/customer-app-url";
import { ReceiptQrDto } from "../dto/receipt-qr.dto";
import { canAccessBranch, StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";

@Injectable()
export class ReceiptQrService {
    constructor(
        @Inject(QrCodeService)
        private readonly qrCodeService: QrCodeService,
        @Inject(ConfigService)
        private readonly configService: ConfigService,
        @InjectRepository(Order)
        private ordersRepository: Repository<Order>,
    ) {}

    /**
     * (Re)prints the receipt QR of an order. Only the token's hash is stored, so the
     * original link can't be rebuilt: a new token is issued and the previous receipt
     * link stops working. Browsers that already scanned it keep their session until
     * it expires, then have to scan the new receipt.
     */
    async reissueReceiptQr(actor: StaffPrincipal, id: number): Promise<ReceiptQrDto> {
        const order = await this.ordersRepository.findOne({ where: { id }, relations: { branch: true } });

        if (!order || !canAccessBranch(actor, order.branch?.id)) {
            throw new NotFoundException(`Order with ID ${id} not found`);
        }

        const claimToken = issueClaimToken();

        await this.ordersRepository.update({ id }, { claimTokenHash: claimToken.hash });

        const url = buildReceiptUrl(resolveCustomerAppUrl(this.configService), claimToken.token);

        return {
            url,
            qrCode: await this.qrCodeService.generateQrCode(url),
        };
    }
}
