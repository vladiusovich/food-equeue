import { Test, TestingModule } from "@nestjs/testing";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { CustomerSessionService } from "../session/customer-session.service";

describe("OrdersController", () => {
    let controller: OrdersController;
    const ordersService = {
        getOrdersStatus: jest.fn(),
    };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [OrdersController],
            providers: [
                { provide: OrdersService, useValue: ordersService },
                // required by CustomerSessionGuard
                { provide: CustomerSessionService, useValue: { resolve: jest.fn() } },
            ],
        }).compile();

        controller = module.get<OrdersController>(OrdersController);
    });

    it("returns the orders status from the service", async () => {
        const status = { inProgress: [], ready: [] };
        ordersService.getOrdersStatus.mockResolvedValue(status);

        await expect(controller.getOrdersStatus()).resolves.toBe(status);
    });
});
