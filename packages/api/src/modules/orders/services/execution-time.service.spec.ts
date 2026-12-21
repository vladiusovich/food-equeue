import { Repository } from "typeorm";
import { Order } from "@/shared";
import { ExecutionTimeService } from "./execution-time.service";

describe("ExecutionTimeService", () => {
    const repository = { find: jest.fn() };
    const service = new ExecutionTimeService(repository as unknown as Repository<Order>);
    const branch = { id: 4, defaultOrderExecutionTime: 7 };
    const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 12, minutes));

    beforeEach(() => repository.find.mockReset());

    it("uses the branch's default until it has a ready order today", async () => {
        repository.find.mockResolvedValue([]);

        await expect(service.getAverage(branch)).resolves.toBe(7);
    });

    it("averages the branch's own ready orders", async () => {
        repository.find.mockResolvedValue([
            { createdAt: at(0), readyAt: at(4) },
            { createdAt: at(0), readyAt: at(6) },
        ]);

        await expect(service.getAverage(branch)).resolves.toBe(5);
        expect(repository.find.mock.calls[0][0].where).toMatchObject({ branch: { id: 4 }, status: "ready" });
    });
});
