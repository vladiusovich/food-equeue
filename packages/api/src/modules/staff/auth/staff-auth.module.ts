import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { StaffSession, StaffUser } from "src/modules/shared";
import { StaffAuthService } from "./staff-auth.service";
import { StaffAuthGuard } from "./staff-auth.guard";
import { StaffAuthController } from "./staff-auth.controller";

/**
 * Staff sessions: login/logout, the guard and @StaffAuth. Every other staff module imports
 * this one to protect its routes; it depends on none of them.
 */
@Module({
    imports: [TypeOrmModule.forFeature([StaffUser, StaffSession])],
    controllers: [StaffAuthController],
    providers: [StaffAuthService, StaffAuthGuard],
    exports: [StaffAuthService, StaffAuthGuard],
})
export class StaffAuthModule {}
