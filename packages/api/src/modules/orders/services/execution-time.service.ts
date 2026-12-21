import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { LessThanOrEqual, MoreThanOrEqual, Repository } from "typeorm";
import { startOfToday, endOfToday } from "date-fns";
import { Branch, Order } from "@/shared";
import { calculateAverage } from "../utils/execution-time.calculator";

@Injectable()
export class ExecutionTimeService {
    constructor(
        @InjectRepository(Order)
        private readonly orderRepository: Repository<Order>,
    ) {}

    /**
     * Today's average minutes from order to "ready" in the branch; the branch's own default
     * until it has a ready order today.
     */
    async getAverage(branch: Pick<Branch, "id" | "defaultOrderExecutionTime">): Promise<number> {
        const readyOrders = await this.getReadyOrders(branch.id);

        if (readyOrders.length === 0) {
            return branch.defaultOrderExecutionTime;
        }

        return calculateAverage(readyOrders);
    }

    private async getReadyOrders(branchId: number) {
        const orders = await this.orderRepository.find({
            where: {
                branch: { id: branchId },
                createdAt: MoreThanOrEqual(startOfToday()),
                readyAt: LessThanOrEqual(endOfToday()),
                status: "ready",
            },
            select: ["createdAt", "readyAt"],
        });

        return orders.filter((order) => order.readyAt);
    }
}
