import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Between, MoreThanOrEqual, Repository } from "typeorm";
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
     * until one of today's orders has been ready.
     */
    async getAverage(branch: Pick<Branch, "id" | "defaultOrderExecutionTime">): Promise<number> {
        const readyOrders = await this.getOrdersReadyToday(branch.id);
        const average = readyOrders.length > 0 ? calculateAverage(readyOrders) : NaN;

        // NaN: no ready orders, or all of them "ready" the instant they were created
        return Number.isFinite(average) ? average : branch.defaultOrderExecutionTime;
    }

    /**
     * Every order of today that reached "ready", whatever its status now: `readyAt` stays
     * set after it is delivered (or cancelled), and those orders count too.
     */
    private getOrdersReadyToday(branchId: number): Promise<Pick<Order, "createdAt" | "readyAt">[]> {
        return this.orderRepository.find({
            where: {
                branch: { id: branchId },
                createdAt: MoreThanOrEqual(startOfToday()),
                readyAt: Between(startOfToday(), endOfToday()),
            },
            select: ["createdAt", "readyAt"],
        });
    }
}
