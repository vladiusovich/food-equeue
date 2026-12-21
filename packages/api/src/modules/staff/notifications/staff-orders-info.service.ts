import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Order } from "../../shared";

@Injectable()
export class StaffOrdersInfoService {
    constructor(
        @InjectRepository(Order)
        private readonly ordersRepository: Repository<Order>,
    ) {}

    /** The orders of one branch: what that branch's room is allowed to see. */
    async getBranchOrders(branchId: number): Promise<Order[]> {
        return this.ordersRepository.find({
            where: { branch: { id: branchId } },
            relations: ["products", "customer"],
            order: { id: "ASC" },
        });
    }
}
