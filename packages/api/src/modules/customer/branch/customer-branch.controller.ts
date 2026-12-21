import { Controller, Get, NotFoundException, ParseIntPipe, Query, UseGuards } from "@nestjs/common";
import { Branch } from "@/shared";
import { BranchesService } from "@/modules/branches/services/branches.service";
import { CustomerSessionGuard } from "@/modules/customer/session/guards/customer-session.guard";
import { CustomerSession } from "@/modules/customer/session/decorators/customer-session.decorator";
import { CustomerSession as CustomerSessionData } from "@/modules/customer/session/types/customer-session.types";

@Controller("branches")
@UseGuards(CustomerSessionGuard)
export class CustomerBranchController {
    constructor(private readonly branchesService: BranchesService) {}

    /**
     * The branch of the scanned order. It comes from the session; `?id=` is optional and,
     * if given, must be that branch (other branches don't exist for a customer).
     */
    @Get("")
    async getBranch(
        @CustomerSession() session: CustomerSessionData,
        @Query("id", new ParseIntPipe({ optional: true })) id?: number,
    ): Promise<Branch> {
        const branch = id === undefined || id === session.branchId ? await this.branchesService.findById(session.branchId) : null;

        if (!branch) {
            throw new NotFoundException({ reason: "not_found", message: "Branch not found" });
        }

        return branch;
    }
}
