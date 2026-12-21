import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsWhere, Repository } from "typeorm";
import { Branch, StaffUser } from "src/modules/shared";
import { StaffAuthService } from "../auth/staff-auth.service";
import { canAccessBranch, resolveTargetBranchId, restrictedBranchId, StaffPrincipal } from "../auth/staff-principal";
import { canAssignRole, isGlobalRole, isStaffRole, StaffRole } from "../auth/roles";
import { hashPassword } from "../auth/password";
import { normalizeLogin } from "../auth/login";

export interface CreateStaffUserRequest {
    login: string;
    name: string;
    password: string;
    role: StaffRole;
    branchId?: number | null;
}

export interface UpdateStaffUserRequest {
    name?: string;
    role?: StaffRole;
    /** Moves the user to another branch (null: no branch, global roles only). */
    branchId?: number | null;
    /** Sets a new password (a reset by a manager/admin); logs the user out everywhere. */
    password?: string;
    isActive?: boolean;
}

export interface StaffUserResponse {
    id: number;
    login: string;
    name: string;
    role: string;
    branchId: number | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const toResponse = (user: StaffUser): StaffUserResponse => ({
    id: user.id,
    login: user.login,
    name: user.name,
    role: user.role,
    branchId: user.branchId,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
});

const forbidden = (reason: string, message: string) => new ForbiddenException({ reason, message });

/**
 * Account management rules, the same for every role (see roles.ts):
 * - you only see and manage accounts in your scope (your branch, or all for global roles);
 * - you only manage accounts whose role you could assign, and only assign those roles;
 * - branch-scoped roles must have a branch;
 * - your own role, status and password are not changed here (no self-lockout or
 *   self-promotion; your password goes through POST /staff/auth/password).
 */
@Injectable()
export class StaffUsersService {
    constructor(
        @InjectRepository(StaffUser)
        private readonly usersRepository: Repository<StaffUser>,
        @InjectRepository(Branch)
        private readonly branchesRepository: Repository<Branch>,
        private readonly authService: StaffAuthService,
    ) {}

    async list(actor: StaffPrincipal, branchId?: number): Promise<StaffUserResponse[]> {
        const restricted = restrictedBranchId(actor);
        const where: FindOptionsWhere<StaffUser> = {};

        if (restricted !== null) {
            where.branchId = restricted;
        } else if (branchId !== undefined) {
            where.branchId = branchId;
        }

        const users = await this.usersRepository.find({ where, order: { id: "ASC" } });

        return users.map(toResponse);
    }

    async create(actor: StaffPrincipal, request: CreateStaffUserRequest): Promise<StaffUserResponse> {
        this.assertCanAssign(actor, request.role);

        const branchId = resolveTargetBranchId(actor, request.branchId);
        await this.assertBranchFits(request.role, branchId);

        const login = normalizeLogin(request.login);

        if (await this.usersRepository.existsBy({ login })) {
            throw new ConflictException({ reason: "login_taken", message: `Login "${login}" is already taken` });
        }

        const saved = await this.usersRepository.save({
            login,
            name: request.name,
            role: request.role,
            branchId,
            isActive: true,
            passwordHash: await hashPassword(request.password),
        });

        return toResponse(saved as StaffUser);
    }

    async update(actor: StaffPrincipal, id: number, request: UpdateStaffUserRequest): Promise<StaffUserResponse> {
        const user = await this.usersRepository.findOneBy({ id });

        // Accounts outside your scope don't exist for you.
        if (!user || !canAccessBranch(actor, user.branchId)) {
            throw new NotFoundException({ reason: "not_found", message: `Staff user ${id} not found` });
        }

        const isSelf = user.id === actor.userId;

        if (isSelf && (request.role !== undefined || request.isActive !== undefined || request.password !== undefined)) {
            throw forbidden("self", "You can't change your own role, status or password here");
        }

        if (!isSelf) {
            if (!isStaffRole(user.role) || !canAssignRole(actor.role, user.role)) {
                throw forbidden("role", `You can't manage a user with the role "${user.role}"`);
            }
        }

        const role = request.role ?? (user.role as StaffRole);

        if (request.role !== undefined) {
            this.assertCanAssign(actor, request.role);
        }

        const branchId = request.branchId === undefined ? user.branchId : resolveTargetBranchId(actor, request.branchId);

        if (request.role !== undefined || request.branchId !== undefined) {
            await this.assertBranchFits(role, branchId);
        }

        const accessChanged = role !== user.role || branchId !== user.branchId;
        const deactivated = request.isActive === false && user.isActive;

        await this.usersRepository.update(
            { id },
            {
                name: request.name ?? user.name,
                role,
                branchId,
                isActive: request.isActive ?? user.isActive,
                ...(request.password === undefined ? {} : { passwordHash: await hashPassword(request.password) }),
            },
        );

        if (deactivated || request.password !== undefined) {
            // Their sessions end now (sockets included), not at the next request.
            await this.authService.revokeSessions(id);
        } else if (accessChanged) {
            // Sessions stay valid (access is re-read on every request); sockets must
            // reconnect to land in the rooms of the new branch / role.
            this.authService.emitAccessChanged({ userId: id });
        }

        return toResponse((await this.usersRepository.findOneByOrFail({ id })) as StaffUser);
    }

    private assertCanAssign(actor: StaffPrincipal, role: StaffRole): void {
        if (!canAssignRole(actor.role, role)) {
            throw forbidden("role", `You can't assign the role "${role}"`);
        }
    }

    private async assertBranchFits(role: StaffRole, branchId: number | null): Promise<void> {
        if (branchId === null) {
            if (!isGlobalRole(role)) {
                throw new BadRequestException({ reason: "branch_required", message: `The role "${role}" needs a branch` });
            }

            return;
        }

        if (!(await this.branchesRepository.existsBy({ id: branchId }))) {
            throw new BadRequestException({ reason: "branch_not_found", message: `Branch ${branchId} not found` });
        }
    }
}
