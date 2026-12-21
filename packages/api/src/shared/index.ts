// The public surface of src/shared: import from "@/shared", never from its files.
export { Order } from "./entities/order.entity";
export { Customer } from "./entities/customer.entity";
export { Product } from "./entities/product.entity";
export { Branch } from "./entities/branch.entity";
export { StaffUser } from "./entities/staff-user.entity";
export { StaffSession } from "./entities/staff-session.entity";

export { ORDER_STATUSES } from "./types/order-status.type";
export type { StatusType } from "./types/order-status.type";
export type { QueueStatus } from "./types/queue-status.type";

export { ORDER_EVENTS } from "./events/order.events";
export type { ExecutionTimeChangedEvent, OrderChangedEvent } from "./events/order.events";
export { STAFF_ACCESS_EVENTS } from "./events/staff-access.events";
export type { StaffAccessChangedEvent } from "./events/staff-access.events";

export { JoiValidationPipe } from "./pipes/joi-validation.pipe";

export { readCookie } from "./utils/cookies";
export { generateClaimToken, hashClaimToken, issueClaimToken } from "./utils/claim-token";
export { createRoute } from "./utils/socket-rooms";
