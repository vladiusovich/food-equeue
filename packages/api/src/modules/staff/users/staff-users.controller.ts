import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from "@nestjs/common";
import Joi from "joi";
import { JoiValidationPipe } from "src/modules/shared/pipes/joi-validation.pipe";
import { CurrentStaff, RequirePermissions, StaffAuth } from "../auth/staff-auth.decorators";
import { StaffPrincipal } from "../auth/staff-principal";
import { STAFF_ROLES } from "../auth/roles";
import { LOGIN_PATTERN } from "../auth/login";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../auth/password";
import { CreateStaffUserRequest, StaffUsersService, UpdateStaffUserRequest } from "./staff-users.service";

const name = Joi.string().trim().min(1).max(128);
const password = Joi.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);
const role = Joi.string().valid(...STAFF_ROLES);
const branchId = Joi.number().integer().positive().allow(null);

const createSchema = Joi.object<CreateStaffUserRequest>({
    login: Joi.string().trim().lowercase().pattern(LOGIN_PATTERN).required().messages({
        "string.pattern.base": "login: 3-64 characters, latin letters, digits, '.', '_' or '-'",
    }),
    name: name.required(),
    password: password.required(),
    role: role.required(),
    branchId,
});

const updateSchema = Joi.object<UpdateStaffUserRequest>({
    name,
    role,
    branchId,
    password,
    isActive: Joi.boolean(),
}).min(1);

const listSchema = Joi.object<{ branchId?: number }>({
    branchId: Joi.number().integer().positive(),
});

@Controller("staff/users")
@StaffAuth("users.read")
export class StaffUsersController {
    constructor(private readonly usersService: StaffUsersService) {}

    /** Your branch's accounts; global roles see all (optionally `?branchId=`). */
    @Get()
    list(@CurrentStaff() actor: StaffPrincipal, @Query(new JoiValidationPipe(listSchema)) query: { branchId?: number }) {
        return this.usersService.list(actor, query.branchId);
    }

    @Post()
    @RequirePermissions("users.write")
    create(@CurrentStaff() actor: StaffPrincipal, @Body(new JoiValidationPipe(createSchema)) body: CreateStaffUserRequest) {
        return this.usersService.create(actor, body);
    }

    /** Rename, change role, move to another branch (`branchId`), reset password, (de)activate. */
    @Patch(":id")
    @RequirePermissions("users.write")
    update(
        @CurrentStaff() actor: StaffPrincipal,
        @Param("id", ParseIntPipe) id: number,
        @Body(new JoiValidationPipe(updateSchema)) body: UpdateStaffUserRequest,
    ) {
        return this.usersService.update(actor, id, body);
    }
}
