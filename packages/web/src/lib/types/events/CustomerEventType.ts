export const customerEvents = [
    "customer.orders.updated",
    "customer.orders.executionTimeChanged",
] as const;

export type CustomerEventType = typeof customerEvents[number];
