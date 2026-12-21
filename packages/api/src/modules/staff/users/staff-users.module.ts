import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Branch, StaffUser } from "src/modules/shared";
import { StaffAuthModule } from "../auth/staff-auth.module";
import { StaffUsersController } from "./staff-users.controller";
import { StaffUsersService } from "./staff-users.service";

@Module({
    imports: [StaffAuthModule, TypeOrmModule.forFeature([StaffUser, Branch])],
    controllers: [StaffUsersController],
    providers: [StaffUsersService],
})
export class StaffUsersModule {}
