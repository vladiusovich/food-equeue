import { Repository } from "typeorm";
import { Order } from "@/shared";
import { ExecutionTimeService } from "./execution-time.service";

describe("ExecutionTimeService", () => {
    const repository = { find: jest.fn() };
    const service = new ExecutionTimeService(repository as unknown as Repository<Order>);
    const branch = { id: 4, defaultOrderExecutionTime: 7 };
    const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 12, minutes));

    beforeEach(() => repository.find.mockReset());

    it("uses the branch's default until one of today's orders has been ready", async () => {
        repository.find.mockResolvedValue([]);

        await expect(service.getAverage(branch)).resolves.toBe(7);
    });

    it("averages the branch's orders that reached ready today, whatever their status now", async () => {
        repository.find.mockResolvedValue([
            { createdAt: at(0), readyAt: at(4) },
            { createdAt: at(0), readyAt: at(6) },
        ]);

        await expect(service.getAverage(branch)).resolves.toBe(5);

        const where = repository.find.mock.calls[0][0].where;
        expect(where).toMatchObject({ branch: { id: 4 } });
        expect(where.readyAt).toBeDefined();
        expect(where).not.toHaveProperty("status");
    });

    it("falls back to the default when no order took any time", async () => {
        repository.find.mockResolvedValue([{ createdAt: at(0), readyAt: at(0) }]);

        await expect(service.getAverage(branch)).resolves.toBe(7);
    });
});
