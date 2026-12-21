import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Branch } from "@/shared";
import { BranchesService } from "./services/branches.service";

/** Branch lookups for the customer and staff sides; the HTTP routes live with them. */
@Module({
    imports: [TypeOrmModule.forFeature([Branch])],
    providers: [BranchesService],
    exports: [BranchesService],
})
export class BranchesModule {}
