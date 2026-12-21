import { Test, TestingModule } from "@nestjs/testing";
import { CustomerQueueController } from "./customer-queue.controller";
import { OrdersQueueService } from "@/modules/orders/services/orders-queue.service";
import { CustomerSessionService } from "@/modules/customer/session/services/customer-session.service";

describe("CustomerQueueController", () => {
    let controller: CustomerQueueController;
    const ordersQueueService = {
        getQueueStatus: jest.fn(),
    };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [CustomerQueueController],
            providers: [
                { provide: OrdersQueueService, useValue: ordersQueueService },
                // required by CustomerSessionGuard
                { provide: CustomerSessionService, useValue: { resolve: jest.fn() } },
            ],
        }).compile();

        controller = module.get<CustomerQueueController>(CustomerQueueController);
    });

    it("returns the queue of the session's branch only", async () => {
        const status = { inProgress: ["3"], ready: [] };
        ordersQueueService.getQueueStatus.mockResolvedValue(status);

        await expect(controller.getQueueStatus({ orderId: 3, branchId: 2 })).resolves.toBe(status);
        expect(ordersQueueService.getQueueStatus).toHaveBeenCalledWith(2);
    });
});
