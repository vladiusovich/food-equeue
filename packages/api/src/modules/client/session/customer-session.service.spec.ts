import { ConfigService } from "@nestjs/config";
import { Repository } from "typeorm";
import { Order } from "src/modules/shared";
import { hashClaimToken } from "src/modules/shared/utils/claim-token";
import { CustomerSessionService } from "./customer-session.service";

const HOUR = 60 * 60 * 1000;
const now = new Date("2026-12-21T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * HOUR);

describe("CustomerSessionService", () => {
    const repository = { findOne: jest.fn() };
    const config = { get: jest.fn((key: string, fallback?: unknown) => fallback) };
    const service = new CustomerSessionService(
        repository as unknown as Repository<Order>,
        config as unknown as ConfigService,
    );

    const order = (overrides: Partial<Order>) =>
        ({ id: 7, status: "pending", updatedAt: now, branch: { id: 2 }, ...overrides }) as Order;

    beforeEach(() => repository.findOne.mockReset());

    it("resolves an open order by the hash of the token", async () => {
        repository.findOne.mockResolvedValue(order({ status: "inProgress" }));

        await expect(service.resolve("token", now)).resolves.toEqual({
            state: "active",
            session: { orderId: 7, branchId: 2 },
        });
        expect(repository.findOne.mock.calls[0][0].where).toEqual({ claimTokenHash: hashClaimToken("token") });
    });

    it("returns not_found without a token or for an unknown one", async () => {
        await expect(service.resolve(undefined, now)).resolves.toEqual({ state: "not_found" });
        expect(repository.findOne).not.toHaveBeenCalled();

        repository.findOne.mockResolvedValue(null);
        await expect(service.resolve("nope", now)).resolves.toEqual({ state: "not_found" });
    });

    it("keeps a delivered order visible during the grace period, then expires it", async () => {
        repository.findOne.mockResolvedValue(order({ status: "delivered", deliveredAt: hoursAgo(2) }));
        await expect(service.resolve("token", now)).resolves.toMatchObject({ state: "active" });

        repository.findOne.mockResolvedValue(order({ status: "delivered", deliveredAt: hoursAgo(4) }));
        await expect(service.resolve("token", now)).resolves.toEqual({ state: "expired" });
    });

    it("falls back to updatedAt for cancelled orders", () => {
        expect(service.isAccessible(order({ status: "cancelled", updatedAt: hoursAgo(1) }), now)).toBe(true);
        expect(service.isAccessible(order({ status: "cancelled", updatedAt: hoursAgo(5) }), now)).toBe(false);
    });
});
