import {
    ConnectedSocket,
    MessageBody,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnGatewayInit,
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
} from "@nestjs/websockets";
import { Namespace, Socket } from "socket.io";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Inject } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { STAFF_ACCESS_EVENTS, StaffAccessChangedEvent } from "@/shared";
import { readCookie } from "@/shared";
import { createRoute, ROOMS } from "../utils/rooms.routing";
import { STAFF_EVENTS } from "../constants/staff-socket.constants";
import { StaffAuthService } from "@/modules/staff/auth/services/staff-auth.service";
import { restrictedBranchId, StaffPrincipal } from "@/modules/staff/auth/access/staff-principal";
import { hasPermission, isGlobalRole } from "@/modules/staff/auth/access/roles";
import { STAFF_SESSION_COOKIE } from "@/modules/staff/auth/cookies/staff-session.cookie";

type StaffSocket = Socket & { data: { staff?: StaffPrincipal } };

const userRoom = (userId: number) => createRoute([ROOMS.STAFF_USER, userId]);

// No CORS: like the customer socket, the staff app reaches socket.io through its own
// origin (reverse proxy), which is also what makes the browser send the session cookie.
@WebSocketGateway({ namespace: "admin" })
export class StaffGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server!: Namespace;

    constructor(
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
        private readonly authService: StaffAuthService,
    ) {}

    /**
     * Handshake check: a valid staff session that may read orders. Otherwise the client
     * gets `connect_error` with the message `unauthorized` (no/expired session) or
     * `forbidden`.
     */
    afterInit(namespace: Namespace): void {
        namespace.use(async (socket: StaffSocket, next) => {
            try {
                const principal = await this.authService.resolve(readCookie(socket.handshake.headers.cookie, STAFF_SESSION_COOKIE));

                if (!principal) {
                    next(new Error("unauthorized"));
                    return;
                }

                const hasBranch = isGlobalRole(principal.role) || principal.branchId !== null;

                if (!hasBranch || !hasPermission(principal.role, "orders.read")) {
                    next(new Error("forbidden"));
                    return;
                }

                socket.data.staff = principal;
                next();
            } catch (error) {
                this.logger.error(`Staff socket auth failed: ${error}`);
                next(new Error("unauthorized"));
            }
        });
    }

    /** Rooms come from the account: the user's own room, plus their branch's. */
    handleConnection(client: StaffSocket): void {
        const staff = client.data.staff!;

        client.join(userRoom(staff.userId));

        if (staff.branchId !== null) {
            client.join(createRoute([ROOMS.BRANCH, staff.branchId]));
        }

        this.logger.verbose(`Staff ${staff.login} connected: ${client.id}, branch ${staff.branchId ?? "-"}`);
    }

    handleDisconnect(client: Socket): void {
        this.logger.verbose(`Staff disconnected: ${client.id}`);
    }

    /**
     * Global roles (admins) watch any branch: they pick it with this event. Branch-scoped
     * users are already in their branch's room and can't join another one.
     */
    @SubscribeMessage(STAFF_EVENTS.USER_JOIN)
    handleJoin(@MessageBody() data: { branchId?: unknown }, @ConnectedSocket() client: StaffSocket): string {
        const staff = client.data.staff!;
        const branchId = Number(data?.branchId);

        if (restrictedBranchId(staff) !== null) {
            return "forbidden";
        }

        if (!Number.isInteger(branchId) || branchId <= 0) {
            return "invalid";
        }

        client.join(createRoute([ROOMS.BRANCH, branchId]));
        this.logger.verbose(`Staff ${staff.login} watches branch ${branchId}`);

        return "ok";
    }

    /**
     * Sessions revoked, or role / branch changed: drop the affected sockets. The staff app
     * reconnects, and the handshake either refuses it or puts it in the right rooms.
     */
    @OnEvent(STAFF_ACCESS_EVENTS.ACCESS_CHANGED)
    async handleAccessChanged(event: StaffAccessChangedEvent): Promise<void> {
        const sockets = await this.server.in(userRoom(event.userId)).fetchSockets();

        for (const socket of sockets) {
            const sessionId = (socket.data as StaffSocket["data"]).staff?.sessionId;

            if (event.sessionId !== undefined && sessionId !== event.sessionId) continue;
            if (event.exceptSessionId !== undefined && sessionId === event.exceptSessionId) continue;

            socket.disconnect(true);
        }
    }
}
