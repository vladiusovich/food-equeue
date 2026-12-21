import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Order, Customer, Product, Branch } from "src/modules/shared";
import { SeederService } from "./seeder.service";

describe("SeederService", () => {
    let service: SeederService;
    const repos = {
        branch: { save: jest.fn() },
        product: { save: jest.fn() },
        customer: { save: jest.fn() },
        order: { save: jest.fn() },
    };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                SeederService,
                { provide: getRepositoryToken(Branch), useValue: repos.branch },
                { provide: getRepositoryToken(Product), useValue: repos.product },
                { provide: getRepositoryToken(Customer), useValue: repos.customer },
                { provide: getRepositoryToken(Order), useValue: repos.order },
                { provide: WINSTON_MODULE_PROVIDER, useValue: { info: jest.fn() } },
            ],
        }).compile();

        service = module.get<SeederService>(SeederService);
    });

    it("seeds branches before orders that reference them", async () => {
        const calls: string[] = [];
        for (const [name, repo] of Object.entries(repos)) {
            repo.save.mockImplementation(async () => calls.push(name));
        }

        await service.seed();

        expect(calls).toEqual(["branch", "product", "customer", "order"]);
    });

    it("seeds orders with hashes (used by QR codes)", async () => {
        await service.seed();

        const orders = repos.order.save.mock.calls[0][0] as Order[];
        expect(orders.length).toBeGreaterThan(0);
        for (const order of orders) {
            expect(order.hash).toBeTruthy();
        }
    });
});
