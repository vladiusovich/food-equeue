import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash, randomBytes } from "crypto";
import { FindOptionsWhere, LessThan, Not, Repository } from "typeorm";
import { STAFF_ACCESS_EVENTS, StaffAccessChangedEvent, StaffSession, StaffUser } from "@/shared";
import { useSecureCookies } from "@/config/customer-app-url";
import { hashPassword, verifyPassword } from "../credentials/password";
import { normalizeLogin } from "../credentials/login";
import { isStaffRole } from "../access/roles";
import { StaffPrincipal } from "../access/staff-principal";

const HOUR_MS = 60 * 60 * 1000;

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

const toPrincipal = (sessionId: number, user: StaffUser): StaffPrincipal => ({
    sessionId,
    userId: user.id,
    login: user.login,
    name: user.name,
    // Callers check isStaffRole first
    role: user.role as StaffPrincipal["role"],
    branchId: user.branchId,
});

@Injectable()
export class StaffAuthService {
    // Verified against when the login doesn't exist, so that case costs one scrypt like a
    // wrong password does, and response times don't reveal which logins exist.
    private readonly dummyHash = hashPassword(randomBytes(16).toString("hex"));

    constructor(
        @InjectRepository(StaffUser)
        private readonly usersRepository: Repository<StaffUser>,
        @InjectRepository(StaffSession)
        private readonly sessionsRepository: Repository<StaffSession>,
        @Inject(ConfigService)
        private readonly configService: ConfigService,
        private readonly eventEmitter: EventEmitter2,
    ) {}

    get sessionTtlMs(): number {
        return this.configService.get<number>("STAFF_SESSION_TTL_HOURS", 12) * HOUR_MS;
    }

    get useSecureCookie(): boolean {
        return useSecureCookies(this.configService);
    }

    /**
     * Returns a new session token (for the cookie) or `null`. Unknown login, wrong password
     * and a deactivated account look the same to the caller.
     */
    async login(login: string, password: string, now: Date = new Date()): Promise<{ token: string; principal: StaffPrincipal } | null> {
        const user = await this.findWithPasswordHash({ login: normalizeLogin(login) });
        const valid = await verifyPassword(password, user?.passwordHash ?? (await this.dummyHash));

        if (!user || !valid || !user.isActive || !isStaffRole(user.role)) {
            return null;
        }

        // Housekeeping: expired sessions are useless; logins are a cheap moment to drop them.
        await this.sessionsRepository.delete({ expiresAt: LessThan(now) });

        const token = randomBytes(32).toString("base64url");
        const session = await this.sessionsRepository.save({
            tokenHash: hashToken(token),
            userId: user.id,
            expiresAt: new Date(now.getTime() + this.sessionTtlMs),
        });

        return { token, principal: toPrincipal(session.id, user) };
    }

    /**
     * Turns the cookie token into the current user. The account is re-read on every call,
     * so a new role or branch applies at once and deactivation logs the user out.
     */
    async resolve(token: string | undefined, now: Date = new Date()): Promise<StaffPrincipal | null> {
        if (!token) {
            return null;
        }

        const session = await this.sessionsRepository.findOne({
            where: { tokenHash: hashToken(token) },
            relations: { user: true },
        });

        if (!session?.user || session.expiresAt.getTime() <= now.getTime()) {
            return null;
        }

        if (!session.user.isActive || !isStaffRole(session.user.role)) {
            return null;
        }

        return toPrincipal(session.id, session.user);
    }

    async logout(principal: StaffPrincipal): Promise<void> {
        await this.sessionsRepository.delete({ id: principal.sessionId });
        this.emitAccessChanged({ userId: principal.userId, sessionId: principal.sessionId });
    }

    /** Logs the user out everywhere (or everywhere but one session) and drops their sockets. */
    async revokeSessions(userId: number, exceptSessionId?: number): Promise<void> {
        const where: FindOptionsWhere<StaffSession> = { userId };

        if (exceptSessionId !== undefined) {
            where.id = Not(exceptSessionId);
        }

        await this.sessionsRepository.delete(where);
        this.emitAccessChanged({ userId, exceptSessionId });
    }

    /** Asks for the current password; the user's other sessions are logged out. */
    async changeOwnPassword(principal: StaffPrincipal, currentPassword: string, newPassword: string): Promise<void> {
        const user = await this.findWithPasswordHash({ id: principal.userId });

        if (!user?.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) {
            throw new BadRequestException({ reason: "wrong_password", message: "The current password is incorrect" });
        }

        await this.usersRepository.update({ id: user.id }, { passwordHash: await hashPassword(newPassword) });
        await this.revokeSessions(user.id, principal.sessionId);
    }

    /** Role or branch changed: sockets reconnect and land in the rooms the new access allows. */
    emitAccessChanged(event: StaffAccessChangedEvent): void {
        this.eventEmitter.emit(STAFF_ACCESS_EVENTS.ACCESS_CHANGED, event);
    }

    private findWithPasswordHash(where: FindOptionsWhere<StaffUser>): Promise<StaffUser | null> {
        // passwordHash is `select: false`: it has to be asked for explicitly.
        return this.usersRepository.findOne({
            where,
            select: { id: true, login: true, name: true, role: true, branchId: true, isActive: true, passwordHash: true },
        });
    }
}
