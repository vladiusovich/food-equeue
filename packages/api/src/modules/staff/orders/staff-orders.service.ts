import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { EventEmitter2 } from "@nestjs/event-emitter";
import CreateOrderRequest from "./models/requests/create-order.request";
import { Order, Customer, Product, Branch } from "src/modules/shared";
import UpdateOrderRequest from "./models/requests/update-order.request";
import FindOrderRequest from "./models/requests/find-order.request";
import { issueClaimToken } from "src/modules/shared/utils/claim-token";
import { buildReceiptUrl, resolveCustomerAppUrl } from "src/config/customer-app-url";

export type CreatedOrder = Order & { receiptUrl: string };

@Injectable()
export class OrdersStaffService {
    constructor (
        private eventEmitter: EventEmitter2,
        @InjectRepository(Order)
        private ordersRepository: Repository<Order>,

        @InjectRepository(Branch)
        private branchesRepository: Repository<Branch>,
        @InjectRepository(Customer)
        private customersRepository: Repository<Customer>,

        @InjectRepository(Product)
        private productsRepository: Repository<Product>,

        @Inject(ConfigService)
        private readonly configService: ConfigService,

        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    async find (request: FindOrderRequest): Promise<Order[]> {
        const orders = await this.ordersRepository.find({
            relations: {
                customer: true,
                products: true,
            },
            where: {
                ...request,
            },
        });

        return orders ?? [];
    }

    async create (request: CreateOrderRequest): Promise<CreatedOrder> {
        const newOrder = new Order();

        // Set customer if customerId is provided
        newOrder.customer = request.customerId ? await this.customersRepository.findOneBy({ id: request.customerId }) : null;

        const branch = await this.branchesRepository.findOneBy({ id: request.branchId });

        if (!branch) {
            throw new Error(`Branch with id ${request.branchId} not found`);
        }

        // The raw token leaves the server only in this response (as the receipt link);
        // the DB keeps its hash.
        const claimToken = issueClaimToken();

        newOrder.status = "pending";
        newOrder.products = await this.productsRepository.findBy({ id: In(request.products) });
        newOrder.branch = branch;
        newOrder.claimTokenHash = claimToken.hash;

        const createdOrder = await this.ordersRepository.save(newOrder);

        this.logger.info(`Order created successfully: ${createdOrder.id}`);

        // Keep the token hash out of events and responses.
        const order: Order = { ...createdOrder };
        delete order.claimTokenHash;

        this.eventEmitter.emit("order.created", order);

        return {
            ...order,
            receiptUrl: buildReceiptUrl(resolveCustomerAppUrl(this.configService), claimToken.token),
        } as CreatedOrder;
    }

    async update (order: UpdateOrderRequest): Promise<Order> {
        const toUpdateOrder = await this.ordersRepository.findOne({
            relations: {
                customer: true,
                products: true,
                branch: true,
            },
            where: {
                id: order.id,
            },
        });

        if (!toUpdateOrder) {
            throw new Error(`Order with id ${order.id} not found`);
        }

        const updatedOrder = await this.ordersRepository.save({
            ...toUpdateOrder,
            status: order.status,
            readyAt: order.status === "ready" ? new Date() : undefined,
            deliveredAt: order.status === "delivered" ? new Date() : undefined,
        });

        this.eventEmitter.emit("order.updated", { ...toUpdateOrder, updatedOrder });

        return updatedOrder;
    }
}
