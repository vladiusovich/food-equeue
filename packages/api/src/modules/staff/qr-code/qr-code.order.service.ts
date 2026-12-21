import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ConfigService } from "@nestjs/config";
import { QrCodeService } from "./qr-code.service";
import { Order } from "../../shared";
import { issueClaimToken } from "../../shared/utils/claim-token";
import { buildReceiptUrl, resolveClientAppUrl } from "src/config/client-app-url";
import QrInfo from "./models/qr-info";

@Injectable()
export class QrCodeOrderService {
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
    async reissueReceiptQr(id: number): Promise<QrInfo> {
        const exists = await this.ordersRepository.existsBy({ id });

        if (!exists) {
            throw new NotFoundException(`Order with ID ${id} not found`);
        }

        const claimToken = issueClaimToken();

        await this.ordersRepository.update({ id }, { claimTokenHash: claimToken.hash });

        const url = buildReceiptUrl(resolveClientAppUrl(this.configService), claimToken.token);
        const isDev = this.configService.get<boolean>("IS_DEV", false);

        return {
            url: isDev ? url : undefined,
            qrCode: await this.qrCodeService.generateQrCode(url),
        };
    }
}
