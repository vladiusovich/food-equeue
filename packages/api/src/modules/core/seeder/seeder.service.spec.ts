import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Order, Customer, Product, Branch, StaffUser } from "src/modules/shared";
import { ConfigService } from "@nestjs/config";
import { hashClaimToken } from "src/modules/shared/utils/claim-token";
import { verifyPassword } from "src/modules/staff/auth/password";
import { DEV_CLAIM_TOKENS, DEV_STAFF_PASSWORD, DEV_STAFF_USERS, SeederService } from "./seeder.service";

describe("SeederService", () => {
    let service: SeederService;
    const repos = {
        branch: { save: jest.fn() },
        product: { save: jest.fn() },
        customer: { save: jest.fn() },
        order: { save: jest.fn() },
    };
    const staffUsers = { upsert: jest.fn() };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                SeederService,
                { provide: getRepositoryToken(Branch), useValue: repos.branch },
                { provide: getRepositoryToken(Product), useValue: repos.product },
                { provide: getRepositoryToken(Customer), useValue: repos.customer },
                { provide: getRepositoryToken(Order), useValue: repos.order },
                { provide: getRepositoryToken(StaffUser), useValue: staffUsers },
                { provide: ConfigService, useValue: { get: (key: string) => (key === "CUSTOMER_APP_URL" ? "http://app.test" : undefined) } },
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

    it("seeds orders with the hashes of the fixed dev receipt tokens", async () => {
        await service.seed();

        const orders = repos.order.save.mock.calls[0][0] as Order[];
        expect(orders.map((order) => order.claimTokenHash)).toEqual(DEV_CLAIM_TOKENS.map(hashClaimToken));
    });

    it("upserts the demo staff accounts by login with a working password", async () => {
        await service.seed();

        const [users, conflictPaths] = staffUsers.upsert.mock.calls[0];
        expect(conflictPaths).toEqual(["login"]);
        expect(users.map((user: StaffUser) => user.login)).toEqual(DEV_STAFF_USERS.map((user) => user.login));
        await expect(verifyPassword(DEV_STAFF_PASSWORD, users[0].passwordHash)).resolves.toBe(true);
    });
});
