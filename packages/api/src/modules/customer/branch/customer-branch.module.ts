import { Module } from "@nestjs/common";
import { BranchesModule } from "@/modules/branches/branches.module";
import { CustomerSessionModule } from "@/modules/customer/session/customer-session.module";
import { CustomerBranchController } from "./customer-branch.controller";

@Module({
    imports: [BranchesModule, CustomerSessionModule],
    controllers: [CustomerBranchController],
})
export class CustomerBranchModule {}
