import { Module } from "@nestjs/common";
import { BranchesController } from "./branches.controller";
import { BranchesService } from "./services/branches.service";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Branch, Order } from "@/shared";

@Module({
    imports: [TypeOrmModule.forFeature([Branch, Order])],
    controllers: [BranchesController],
    providers: [BranchesService],
    exports: [TypeOrmModule],
})
export class BranchesModule {}
