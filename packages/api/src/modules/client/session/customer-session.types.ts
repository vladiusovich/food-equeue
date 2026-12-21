/** Who the customer is: the order they scanned. Derived on the server, never sent by the client. */
export interface CustomerSession {
    orderId: number;
    branchId: number;
}
