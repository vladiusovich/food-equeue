export const ORDER_EVENTS = {
    CREATED: "order.created",
    UPDATED: "order.updated",
    EXECUTION_TIME_CHANGED: "order.executionTimeChanged",
} as const;

/** Payload of `CREATED` and `UPDATED`: which order changed, and whose screens must refresh. */
export interface OrderChangedEvent {
    orderId: number;
    branchId: number;
}

/** Payload of `EXECUTION_TIME_CHANGED`: today's average time to "ready" in one branch. */
export interface ExecutionTimeChangedEvent {
    branchId: number;
    minutes: number;
}
