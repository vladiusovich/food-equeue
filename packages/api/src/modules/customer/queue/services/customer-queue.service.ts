import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Order, QueueStatus } from "@/shared";

const getId = (order: Order): string => order.id.toString();

@Injectable()
export class CustomerQueueService {
    constructor(
        @InjectRepository(Order)
        private ordersRepository: Repository<Order>,
    ) {}

    async getOrdersStatus(): Promise<QueueStatus> {
        const orders = await this.ordersRepository.findBy({
            status: In(["pending", "inProgress", "ready"]),
        });

        return {
            inProgress: orders.filter((order) => order.status === "inProgress" || order.status === "pending").map(getId),
            ready: orders.filter((order) => order.status === "ready").map(getId),
        };
    }
}
