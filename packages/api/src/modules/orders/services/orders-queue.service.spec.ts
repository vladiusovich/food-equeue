import { Repository } from "typeorm";
import { Order } from "@/shared";
import { OrdersQueueService } from "./orders-queue.service";

describe("OrdersQueueService", () => {
    const repository = { find: jest.fn() };
    const service = new OrdersQueueService(repository as unknown as Repository<Order>);

    beforeEach(() => repository.find.mockReset());

    it("builds the queue of one branch only", async () => {
        repository.find.mockResolvedValue([
            { id: 1, status: "pending" },
            { id: 2, status: "inProgress" },
            { id: 3, status: "ready" },
        ]);

        await expect(service.getQueueStatus(2)).resolves.toEqual({ inProgress: ["1", "2"], ready: ["3"] });
        expect(repository.find.mock.calls[0][0].where).toMatchObject({ branch: { id: 2 } });
    });

    it("lists the orders of one branch only for staff", async () => {
        repository.find.mockResolvedValue([]);

        await service.getBranchOrders(5);

        expect(repository.find.mock.calls[0][0].where).toEqual({ branch: { id: 5 } });
    });
});
