import {
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnGatewayInit,
    WebSocketGateway,
    WebSocketServer,
} from "@nestjs/websockets";
import { Namespace, Socket } from "socket.io";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Inject } from "@nestjs/common";
import { createRoute } from "../utils/rooms.routing";
import { ROOMS } from "../constants/customer-socket.constants";
import { CustomerSessionService } from "@/modules/customer/session/services/customer-session.service";
import { CustomerSession } from "@/modules/customer/session/types/customer-session.types";
import { readCookie } from "@/shared";
import { SESSION_COOKIE } from "@/modules/customer/session/cookies/customer-session.cookie";

type CustomerSocket = Socket & { data: { session?: CustomerSession } };

// No CORS: the web app reaches socket.io through its own origin (reverse proxy), which is
// also what makes the browser send the session cookie with the handshake.
@WebSocketGateway({ namespace: "customers" })
export class CustomersGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server!: Namespace;

    constructor(
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
        private readonly sessionService: CustomerSessionService,
    ) {}

    /**
     * Rejects handshakes without a valid session. The client sees `connect_error` with
     * the message `unauthorized` and should ask the customer to scan the receipt again.
     */
    afterInit(namespace: Namespace): void {
        namespace.use(async (socket: CustomerSocket, next) => {
            try {
                const token = readCookie(socket.handshake.headers.cookie, SESSION_COOKIE);
                const resolution = await this.sessionService.resolve(token);

                if (resolution.state !== "active") {
                    next(new Error("unauthorized"));
                    return;
                }

                socket.data.session = resolution.session;
                next();
            } catch (error) {
                this.logger.error(`Customer socket auth failed: ${error}`);
                next(new Error("unauthorized"));
            }
        });
    }

    /** Rooms come from the session; the client cannot choose them. */
    handleConnection(client: CustomerSocket): void {
        const session = client.data.session!;

        client.join(createRoute([ROOMS.BRANCH, session.branchId]));
        this.logger.info(`Customer ${client.id} (order ${session.orderId}) joined branch ${session.branchId}`);
    }

    handleDisconnect(client: Socket): void {
        this.logger.info(`Customer disconnected: ${client.id}`);
    }
}
