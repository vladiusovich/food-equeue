import { StatusType } from "@/shared";

export interface CustomerOrderDto {
    orderId: number;
    branchId: number;
    status: StatusType;
    products: string[];
    customer: string | null;
    createdAt: Date;
    readyAt: Date | null;
    deliveredAt: Date | null;
}


