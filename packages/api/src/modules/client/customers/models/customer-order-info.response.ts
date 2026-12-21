import { StatusType } from "src/modules/shared";

interface CustomerOrderInfoResponse {
    orderId: number;
    branchId: number;
    status: StatusType;
    products: string[];
    customer: string | null;
    createdAt: Date;
    readyAt: Date | null;
    deliveredAt: Date | null;
}

export default CustomerOrderInfoResponse;
