import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { RequestWithCustomerSession } from "../guards/customer-session.guard";
import { CustomerSession as CustomerSessionData } from "../types/customer-session.types";

/** The session set by CustomerSessionGuard; use only on guarded routes. */
export const CustomerSession = createParamDecorator(
    (_data: unknown, context: ExecutionContext): CustomerSessionData =>
        context.switchToHttp().getRequest<RequestWithCustomerSession>().customerSession!,
);
