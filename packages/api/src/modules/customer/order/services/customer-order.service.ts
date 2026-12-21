import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Order } from "@/shared";
import { CustomerOrderDto } from "../dto/customer-order.dto";
import { formatFullName } from "../utils/format-full-name";

@Injectable()
export class CustomerOrderService {
    constructor(
        @InjectRepository(Order)
        private ordersRepository: Repository<Order>,
    ) {}

    async getOrder(orderId: number): Promise<CustomerOrderDto> {
        const order = await this.ordersRepository.findOne({
            where: { id: orderId },
            relations: { branch: true, products: true, customer: true },
        });

        if (!order) {
            throw new NotFoundException("Order not found");
        }

        return {
            orderId: order.id,
            branchId: order.branch.id,
            status: order.status,
            products: order.products.map((product) => product.name),
            customer: formatFullName(order.customer),
            createdAt: order.createdAt,
            readyAt: order.readyAt ?? null,
            deliveredAt: order.deliveredAt ?? null,
        };
    }
}
