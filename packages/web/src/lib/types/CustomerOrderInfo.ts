interface CustomerOrderInfo {
    orderId: number;
    branchId: number;
    status: string;
    products: string[];
    customer: string | null;
    createdAt: string;
    readyAt: string | null;
    deliveredAt: string | null;
}
