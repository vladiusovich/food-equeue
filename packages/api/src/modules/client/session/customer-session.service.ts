import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Order } from "src/modules/shared";
import { hashClaimToken } from "src/modules/shared/utils/claim-token";
import { resolveClientAppUrl } from "src/config/client-app-url";
import { CustomerSession } from "./customer-session.types";

export type SessionResolution =
    | { state: "active"; session: CustomerSession }
    | { state: "expired" }
    | { state: "not_found" };

const HOUR_MS = 60 * 60 * 1000;

@Injectable()
export class CustomerSessionService {
    constructor(
        @InjectRepository(Order)
        private readonly ordersRepository: Repository<Order>,
        @Inject(ConfigService)
        private readonly configService: ConfigService,
    ) {}

    /** Turns a claim token (from the receipt or the session cookie) into a session. */
    async resolve(token: string | undefined, now: Date = new Date()): Promise<SessionResolution> {
        if (!token) {
            return { state: "not_found" };
        }

        const order = await this.ordersRepository.findOne({
            where: { claimTokenHash: hashClaimToken(token) },
            relations: { branch: true },
        });

        if (!order) {
            return { state: "not_found" };
        }

        if (!this.isAccessible(order, now)) {
            return { state: "expired" };
        }

        return { state: "active", session: { orderId: order.id, branchId: order.branch.id } };
    }

    /**
     * An open order is always accessible. A closed one (delivered / cancelled) stays
     * visible for a grace period, so the customer sees "delivered" instead of an error,
     * and then the receipt stops working.
     */
    isAccessible(order: Pick<Order, "status" | "deliveredAt" | "updatedAt">, now: Date): boolean {
        if (order.status !== "delivered" && order.status !== "cancelled") {
            return true;
        }

        const closedAt = (order.status === "delivered" && order.deliveredAt) || order.updatedAt;
        const graceMs = this.configService.get<number>("CUSTOMER_SESSION_GRACE_HOURS", 3) * HOUR_MS;

        return now.getTime() < new Date(closedAt).getTime() + graceMs;
    }

    get clientAppUrl(): string {
        return resolveClientAppUrl(this.configService);
    }

    /** `Secure` cookies only reach https origins; plain-http LAN testing must work too. */
    get useSecureCookie(): boolean {
        return this.clientAppUrl.startsWith("https://");
    }
}
