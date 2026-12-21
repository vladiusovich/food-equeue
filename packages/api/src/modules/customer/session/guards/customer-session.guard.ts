import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { CustomerSessionService } from "../services/customer-session.service";
import { CustomerSession } from "../types/customer-session.types";
import { readCookie } from "@/shared";
import { SESSION_COOKIE } from "../cookies/customer-session.cookie";

export type RequestWithCustomerSession = Request & { customerSession?: CustomerSession };

@Injectable()
export class CustomerSessionGuard implements CanActivate {
    constructor(private readonly sessionService: CustomerSessionService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<RequestWithCustomerSession>();
        const token = readCookie(request.headers.cookie, SESSION_COOKIE);
        const resolution = await this.sessionService.resolve(token);

        if (resolution.state !== "active") {
            throw new UnauthorizedException({ reason: resolution.state });
        }

        request.customerSession = resolution.session;

        return true;
    }
}
