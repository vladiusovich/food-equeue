import { Test, TestingModule } from "@nestjs/testing";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

describe("OrdersController", () => {
    let controller: OrdersController;
    const ordersService = {
        getOrdersStatus: jest.fn(),
        getCustomerOrderStatus: jest.fn(),
    };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [OrdersController],
            providers: [
                { provide: OrdersService, useValue: ordersService },
                { provide: WINSTON_MODULE_PROVIDER, useValue: { info: jest.fn(), error: jest.fn() } },
            ],
        }).compile();

        controller = module.get<OrdersController>(OrdersController);
    });

    it("returns the orders status from the service", async () => {
        const status = { pending: [], inProgress: [], ready: [] };
        ordersService.getOrdersStatus.mockResolvedValue(status);

        await expect(controller.getOrdersStatus()).resolves.toBe(status);
    });

    it("passes the customer id to the service", async () => {
        ordersService.getCustomerOrderStatus.mockResolvedValue(null);

        await expect(controller.getCustomerOrderStatus(42)).resolves.toBeNull();
        expect(ordersService.getCustomerOrderStatus).toHaveBeenCalledWith(42);
    });
});
