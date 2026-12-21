import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Order, QueueStatus } from "@/shared";

const getId = (order: Order): string => order.id.toString();

/** Every query here is limited to one branch: a branch never sees another one's orders. */
@Injectable()
export class OrdersQueueService {
    constructor(
        @InjectRepository(Order)
        private readonly ordersRepository: Repository<Order>,
    ) {}

    /** Order numbers in progress and ready, for the customer's screen. */
    async getQueueStatus(branchId: number): Promise<QueueStatus> {
        const orders = await this.ordersRepository.find({
            where: { branch: { id: branchId }, status: In(["pending", "inProgress", "ready"]) },
            order: { id: "ASC" },
        });

        return {
            inProgress: orders.filter((order) => order.status === "inProgress" || order.status === "pending").map(getId),
            ready: orders.filter((order) => order.status === "ready").map(getId),
        };
    }

    /** All orders of the branch with their products and customer, for the staff screen. */
    async getBranchOrders(branchId: number): Promise<Order[]> {
        return this.ordersRepository.find({
            where: { branch: { id: branchId } },
            relations: { products: true, customer: true },
            order: { id: "ASC" },
        });
    }
}
