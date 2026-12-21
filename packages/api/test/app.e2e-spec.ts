import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AddressInfo } from "net";
import { io } from "socket.io-client";
import { DataSource } from "typeorm";
import { AppModule } from "../src/app.module";
import { Branch } from "../src/modules/shared";

// Smoke tests against the full AppModule and a real Postgres (see e2e-env.ts).
describe("API (e2e)", () => {
    let app: INestApplication;

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.listen(0); // a real port: socket.io tests need one

        // Orders need a branch; the dev seeder isn't run in tests.
        await app.get(DataSource).getRepository(Branch).save({
            id: 1,
            name: "e2e branch",
            address: "e2e",
            description: "e2e",
            defaultOrderExecutionTime: 5,
        });
    });

    afterAll(async () => {
        await app.close();
    });

    it("GET /branches without ?id is rejected by validation", () => {
        return request(app.getHttpServer()).get("/branches").expect(400);
    });

    it("customer endpoints reject requests without a session", async () => {
        await request(app.getHttpServer()).get("/orders").expect(401);
        await request(app.getHttpServer()).get("/customer/order").expect(401);
        await request(app.getHttpServer())
            .get("/customer/order")
            .set("Cookie", "eq_session=forged")
            .expect(401);
    });

    it("an unknown receipt redirects to the error page without a cookie", async () => {
        const res = await request(app.getHttpServer()).get("/r/unknown-token").expect(302);

        expect(res.headers.location).toBe("http://localhost:5173/scan-error?reason=not_found");
        expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("receipt → cookie → order, and the token hash never leaves the server", async () => {
        const server = app.getHttpServer();
        const created = await request(server).post("/staff/orders").send({ branchId: 1, products: [] }).expect(201);

        expect(created.body.claimTokenHash).toBeUndefined();
        expect(created.body.receiptUrl).toMatch(/^http:\/\/localhost:5173\/api\/r\/[\w-]{22}$/);

        const token = created.body.receiptUrl.split("/").pop();
        const claim = await request(server).get(`/r/${token}`).expect(302);

        expect(claim.headers.location).toBe("http://localhost:5173/order");
        const cookie: string = claim.headers["set-cookie"][0];
        expect(cookie).toMatch(/^eq_session=/);
        expect(cookie).toMatch(/HttpOnly/);
        expect(cookie).toMatch(/SameSite=Lax/);

        const order = await request(server).get("/customer/order").set("Cookie", cookie.split(";")[0]).expect(200);
        expect(order.body).toMatchObject({ orderId: created.body.id, branchId: 1, status: "pending" });

        await request(server).get("/orders").set("Cookie", cookie.split(";")[0]).expect(200);

        const staffList = await request(server).get("/staff/orders").query({ id: created.body.id }).expect(200);
        expect(staffList.body[0].claimTokenHash).toBeUndefined();
    });

    describe("/customers socket", () => {
        const connect = (cookie?: string) =>
            new Promise<string>((resolve) => {
                const { port } = app.getHttpServer().address() as AddressInfo;
                const socket = io(`http://localhost:${port}/customers`, {
                    transports: ["websocket"],
                    extraHeaders: cookie ? { Cookie: cookie } : {},
                    reconnection: false,
                });

                socket.on("connect", () => {
                    socket.close();
                    resolve("connected");
                });
                socket.on("connect_error", (error) => {
                    socket.close();
                    resolve(error.message);
                });
            });

        it("rejects a handshake without a valid session", async () => {
            await expect(connect()).resolves.toBe("unauthorized");
            await expect(connect("eq_session=forged")).resolves.toBe("unauthorized");
        });

        it("accepts a handshake with the receipt session cookie", async () => {
            const created = await request(app.getHttpServer()).post("/staff/orders").send({ branchId: 1, products: [] });
            const token = created.body.receiptUrl.split("/").pop();

            await expect(connect(`eq_session=${token}`)).resolves.toBe("connected");
        });
    });
});
