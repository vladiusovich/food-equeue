import { Inject, Injectable } from "@nestjs/common";
import { Order, Customer, Product, Branch, StaffUser } from "src/modules/shared";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { ConfigService } from "@nestjs/config";
import { hashClaimToken } from "src/modules/shared/utils/claim-token";
import { buildReceiptUrl, resolveCustomerAppUrl } from "src/config/customer-app-url";
import { hashPassword } from "src/modules/staff/auth/password";
import type { StaffRole } from "src/modules/staff/auth/roles";

// Fixed receipt tokens for seeded orders, so dev links survive restarts.
export const DEV_CLAIM_TOKENS = ["dev-order-1", "dev-order-2", "dev-order-3"];

// Demo staff accounts, all with DEV_STAFF_PASSWORD. Throwaway databases only: anyone who
// reads this file knows the admin password.
export const DEV_STAFF_PASSWORD = "dev-password";

export const DEV_STAFF_USERS: { login: string; name: string; role: StaffRole; branchId: number | null }[] = [
    { login: "admin", name: "Demo admin", role: "admin", branchId: null },
    { login: "manager1", name: "Branch 1 manager", role: "manager", branchId: 1 },
    { login: "staff1", name: "Branch 1 cashier", role: "staff", branchId: 1 },
    { login: "staff2", name: "Branch 2 cashier", role: "staff", branchId: 2 },
];

const products = [
    { id: 1, name: "Item 1", price: 10 },
    { id: 2, name: "Item 2", price: 20 },
    { id: 3, name: "Item 3", price: 30 },
    { id: 4, name: "Item 4", price: 40 },
    { id: 5, name: "Item 5", price: 50 },
];

const branches = [
    {
        id: 1,
        name: "Chemi Chachapuri",
        address: "ვაჟა-ფშაველას გამზირი, Tbilisi",
        description: "Description random type of food",
        defaultOrderExecutionTime: 6,
        createdAt: new Date(),
        updatedAt: new Date(),
    },
    {
        id: 2,
        name: "Branch 2",
        address: "Address 2",
        description: "Description 2",
        defaultOrderExecutionTime: 7,
        createdAt: new Date(),
        updatedAt: new Date(),
    },
];

@Injectable()
export class SeederService {
    constructor(
        @InjectRepository(Order)
        private readonly orderRepository: Repository<Order>,

        @InjectRepository(Product)
        private readonly orderItemRepository: Repository<Product>,

        @InjectRepository(Customer)
        private readonly customerRepository: Repository<Customer>,

        @InjectRepository(Branch)
        private readonly branchRepository: Repository<Branch>,

        @InjectRepository(StaffUser)
        private readonly staffUserRepository: Repository<StaffUser>,

        @Inject(ConfigService)
        private readonly configService: ConfigService,

        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    async seed() {
        this.logger.info("Seeding data for dev env...");

        await this.seedBranches();
        await this.seedProducts();
        await this.seedCustomers();
        await this.seedOrders();
        await this.seedStaffUsers();

        this.logger.info("Seeding data for dev env is done");
    }

    async seedProducts() {
        await this.orderItemRepository.save(products);
    }

    async seedCustomers() {
        const customers = [
            {
                id: 1,
                firstName: "John",
                lastName: "Doe",
            },
        ];

        await this.customerRepository.save(customers);
    }

    async seedOrders() {
        const orders: Order[] = [
            {
                id: 1,
                status: "pending",
                products: products,
                createdAt: new Date("2024-07-03T15:10:32.554Z"),
                updatedAt: new Date(),
                branch: branches[0],
                claimTokenHash: hashClaimToken(DEV_CLAIM_TOKENS[0]),
            },
            {
                id: 2,
                status: "pending",
                products: products,
                createdAt: new Date("2024-07-03T15:21:12.554Z"),
                updatedAt: new Date(),
                branch: branches[0],
                claimTokenHash: hashClaimToken(DEV_CLAIM_TOKENS[1]),
            },
            {
                id: 3,
                status: "pending",
                products: products,
                createdAt: new Date("2024-07-03T15:19:32.554Z"),
                updatedAt: new Date(),
                branch: branches[0],
                claimTokenHash: hashClaimToken(DEV_CLAIM_TOKENS[2]),
            },
        ];

        await this.orderRepository.save(orders);

        const appUrl = resolveCustomerAppUrl(this.configService);

        for (const [index, token] of DEV_CLAIM_TOKENS.entries()) {
            this.logger.info(`Receipt link for seeded order ${orders[index].id}: ${buildReceiptUrl(appUrl, token)}`);
        }
    }

    /** Matched by login (no fixed ids): re-seeding resets their role, branch and password. */
    async seedStaffUsers() {
        const passwordHash = await hashPassword(DEV_STAFF_PASSWORD);

        await this.staffUserRepository.upsert(
            DEV_STAFF_USERS.map((user) => ({ ...user, passwordHash, isActive: true })),
            ["login"],
        );

        this.logger.info(
            `Demo staff logins (password "${DEV_STAFF_PASSWORD}"): ${DEV_STAFF_USERS.map((user) => user.login).join(", ")}`,
        );
    }

    async seedBranches() {
        await this.branchRepository.save(branches);
    }
}
