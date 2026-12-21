import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from "@nestjs/common";
import { JoiValidationPipe } from "@/shared";
import { CurrentStaff, RequirePermissions, StaffAuth } from "@/modules/staff/auth/decorators/staff-auth.decorators";
import { StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";
import { StaffUsersService } from "./services/staff-users.service";
import { CreateStaffUserDto, createStaffUserSchema } from "./dto/create-staff-user.dto";
import { UpdateStaffUserDto, updateStaffUserSchema } from "./dto/update-staff-user.dto";
import { ListStaffUsersDto, listStaffUsersSchema } from "./dto/list-staff-users.dto";

@Controller("staff/users")
@StaffAuth("users.read")
export class StaffUsersController {
    constructor(private readonly usersService: StaffUsersService) {}

    /** Your branch's accounts; global roles see all (optionally `?branchId=`). */
    @Get()
    list(@CurrentStaff() actor: StaffPrincipal, @Query(new JoiValidationPipe(listStaffUsersSchema)) query: ListStaffUsersDto) {
        return this.usersService.list(actor, query.branchId);
    }

    @Post()
    @RequirePermissions("users.write")
    create(@CurrentStaff() actor: StaffPrincipal, @Body(new JoiValidationPipe(createStaffUserSchema)) body: CreateStaffUserDto) {
        return this.usersService.create(actor, body);
    }

    /** Rename, change role, move to another branch (`branchId`), reset password, (de)activate. */
    @Patch(":id")
    @RequirePermissions("users.write")
    update(
        @CurrentStaff() actor: StaffPrincipal,
        @Param("id", ParseIntPipe) id: number,
        @Body(new JoiValidationPipe(updateStaffUserSchema)) body: UpdateStaffUserDto,
    ) {
        return this.usersService.update(actor, id, body);
    }
}
