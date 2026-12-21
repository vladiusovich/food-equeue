import { Test, TestingModule } from "@nestjs/testing";
import { CustomerQueueController } from "./customer-queue.controller";
import { CustomerQueueService } from "./services/customer-queue.service";
import { CustomerSessionService } from "@/modules/customer/session/services/customer-session.service";

describe("CustomerQueueController", () => {
    let controller: CustomerQueueController;
    const ordersService = {
        getOrdersStatus: jest.fn(),
    };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [CustomerQueueController],
            providers: [
                { provide: CustomerQueueService, useValue: ordersService },
                // required by CustomerSessionGuard
                { provide: CustomerSessionService, useValue: { resolve: jest.fn() } },
            ],
        }).compile();

        controller = module.get<CustomerQueueController>(CustomerQueueController);
    });

    it("returns the orders status from the service", async () => {
        const status = { inProgress: [], ready: [] };
        ordersService.getOrdersStatus.mockResolvedValue(status);

        await expect(controller.getOrdersStatus()).resolves.toBe(status);
    });
});
