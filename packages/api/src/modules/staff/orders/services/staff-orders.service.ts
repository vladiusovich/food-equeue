import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsWhere, In, Repository } from "typeorm";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { CreateOrderDto } from "../dto/create-order.dto";
import { Order, Customer, Product, Branch, ORDER_EVENTS, OrderChangedEvent, issueClaimToken } from "@/shared";
import { UpdateOrderDto } from "../dto/update-order.dto";
import { FindOrdersDto } from "../dto/find-orders.dto";
import { buildReceiptUrl, resolveCustomerAppUrl } from "@/config/customer-app-url";
import { canAccessBranch, resolveTargetBranchId, restrictedBranchId, StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";

export type CreatedOrder = Order & { receiptUrl: string };

@Injectable()
export class StaffOrdersService {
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

    async find (actor: StaffPrincipal, request: FindOrdersDto): Promise<Order[]> {
        const where: FindOptionsWhere<Order> = {};
        // Branch-scoped users only ever see their own branch, whatever they ask for.
        const branchId = restrictedBranchId(actor) ?? request.branchId;

        if (request.id !== undefined) where.id = request.id;
        if (request.status !== undefined) where.status = request.status;
        if (branchId !== undefined) where.branch = { id: branchId };

        const orders = await this.ordersRepository.find({
            relations: {
                customer: true,
                products: true,
                branch: true,
            },
            where,
            order: { id: "ASC" },
        });

        return orders ?? [];
    }

    async create (actor: StaffPrincipal, request: CreateOrderDto): Promise<CreatedOrder> {
        const branchId = resolveTargetBranchId(actor, request.branchId);

        if (branchId === null) {
            throw new BadRequestException({ reason: "branch_required", message: "branchId is required" });
        }

        const newOrder = new Order();

        // Set customer if customerId is provided
        newOrder.customer = request.customerId ? await this.customersRepository.findOneBy({ id: request.customerId }) : null;

        const branch = await this.branchesRepository.findOneBy({ id: branchId });

        if (!branch) {
            throw new BadRequestException({ reason: "branch_not_found", message: `Branch ${branchId} not found` });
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

        // Keep the token hash out of the response.
        const order: Order = { ...createdOrder };
        delete order.claimTokenHash;

        this.eventEmitter.emit(ORDER_EVENTS.CREATED, { orderId: order.id, branchId: branch.id } satisfies OrderChangedEvent);

        return {
            ...order,
            receiptUrl: buildReceiptUrl(resolveCustomerAppUrl(this.configService), claimToken.token),
        } as CreatedOrder;
    }

    async update (actor: StaffPrincipal, order: UpdateOrderDto): Promise<Order> {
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

        // Orders of other branches don't exist for a branch-scoped user.
        if (!toUpdateOrder || !canAccessBranch(actor, toUpdateOrder.branch?.id)) {
            throw new NotFoundException({ reason: "not_found", message: `Order ${order.id} not found` });
        }

        const updatedOrder = await this.ordersRepository.save({
            ...toUpdateOrder,
            status: order.status,
            readyAt: order.status === "ready" ? new Date() : undefined,
            deliveredAt: order.status === "delivered" ? new Date() : undefined,
        });

        this.eventEmitter.emit(ORDER_EVENTS.UPDATED, { orderId: toUpdateOrder.id, branchId: toUpdateOrder.branch.id } satisfies OrderChangedEvent);

        return updatedOrder;
    }
}
