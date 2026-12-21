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
import { Server, Socket } from "socket.io";
import { WINSTON_MODULE_PROVIDER } from "nest-winston";
import { Logger } from "winston";
import { Inject } from "@nestjs/common";
import { createRoute, ROOMS } from "./utils/rooms.routing";
import { STAFF_EVENTS } from "./constants";

@WebSocketGateway({
    cors: { origin: "*" },
    namespace: "admin",
})
export class AdminGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server!: Server;

    constructor(
        @Inject(WINSTON_MODULE_PROVIDER)
        private readonly logger: Logger,
    ) {}

    afterInit(server: Server): void {
        this.logger.verbose("Admin WS Gateway initialized:", server);
    }

    handleConnection(client: Socket): void {
        this.logger.verbose(`Admin connected: ${client.id}`);
    }

    handleDisconnect(client: Socket): void {
        this.logger.verbose(`Admin disconnected: ${client.id}`);
    }

    // Staff clients join the room of their branch to receive STAFF_EVENTS.ORDERS_UPDATED
    @SubscribeMessage(STAFF_EVENTS.USER_JOIN)
    handleJoin(@MessageBody() data: { branchId: string }, @ConnectedSocket() client: Socket): string {
        this.logger.verbose(`Admin ${client.id} joins branch ${data.branchId}`);
        client.join(createRoute([ROOMS.BRANCH, data.branchId]));
        return "ok";
    }
}
