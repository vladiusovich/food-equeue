import { Controller, Get, Inject, ParseIntPipe, Query } from "@nestjs/common";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { BranchesService } from "./services/branches.service";
import { Branch } from "@/shared";

@Controller("branches")
export class BranchesController {
    constructor(
        private readonly branchesService: BranchesService,
        @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
    ) {}

    @Get("")
    async getBranch(@Query("id", ParseIntPipe) orderId: number): Promise<Branch> {
        return await this.branchesService.getBranch(orderId);
    }
}
