import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AddressInfo } from "net";
import { io } from "socket.io-client";
import { DataSource } from "typeorm";
import { AppModule } from "@/app.module";
import { Branch, Order, StaffSession, StaffUser } from "@/shared";
import { hashPassword } from "@/modules/staff/auth/credentials/password";
import { ExecutionTimeTask } from "@/modules/orders/tasks/execution-time.task";
import { ExecutionTimeService } from "@/modules/orders/services/execution-time.service";
import { startOfToday } from "date-fns";

const PASSWORD = "e2e-password";

// Smoke tests against the full AppModule and a real Postgres (see e2e-env.ts).
describe("API (e2e)", () => {
    let app: INestApplication;
    let server: ReturnType<INestApplication["getHttpServer"]>;
    let adminCookie: string;
    let cashier1Cookie: string;
    let cashier2Cookie: string;

    /** Logs in and returns the `name=value` part of the session cookie. */
    const login = async (loginName: string, password = PASSWORD): Promise<string> => {
        const res = await request(server).post("/staff/auth/login").send({ login: loginName, password }).expect(200);

        return (res.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    };

    const createOrder = (cookie: string, body: object = { products: [] }) =>
        request(server).post("/staff/orders").set("Cookie", cookie).send(body).expect(201);

    /** Opens the receipt link of a created order and returns the `eq_session=...` cookie. */
    const claimReceipt = async (receiptUrl: string): Promise<string> => {
        const res = await request(server).get(`/r/${receiptUrl.split("/").pop()}`).expect(302);

        return (res.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    };

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.listen(0); // a real port: socket.io tests need one
        server = app.getHttpServer();

        // The dev seeder isn't run in tests: create what the tests need. The DB is reused
        // between runs, so start from clean staff tables.
        const dataSource = app.get(DataSource);
        await dataSource.getRepository(Branch).save(
            [1, 2].map((id) => ({
                id,
                name: `e2e branch ${id}`,
                address: "e2e",
                description: "e2e",
                defaultOrderExecutionTime: 5,
            })),
        );
        await dataSource.query(
            `TRUNCATE "${dataSource.getMetadata(StaffSession).tableName}", "${dataSource.getMetadata(StaffUser).tableName}" CASCADE`,
        );
        const passwordHash = await hashPassword(PASSWORD);
        await dataSource.getRepository(StaffUser).insert([
            { login: "admin", name: "Admin", role: "admin", branchId: null, passwordHash },
            { login: "cashier1", name: "Cashier 1", role: "staff", branchId: 1, passwordHash },
            { login: "cashier2", name: "Cashier 2", role: "staff", branchId: 2, passwordHash },
        ]);

        adminCookie = await login("admin");
        cashier1Cookie = await login("cashier1");
        cashier2Cookie = await login("cashier2");
    });

    afterAll(async () => {
        await app.close();
    });

    describe("staff auth", () => {
        it("every /staff route except login needs a session", async () => {
            // Walk the Express router, so a newly added staff route without @StaffAuth fails here.
            type Layer = { route?: { path: string; methods: Record<string, boolean> } };
            const layers: Layer[] = app.getHttpAdapter().getInstance()._router.stack;
            const routes = layers
                .filter((layer) => layer.route?.path.startsWith("/staff"))
                .flatMap((layer) => Object.keys(layer.route!.methods).map((method) => [method, layer.route!.path] as const))
                .filter(([method, path]) => !(method === "post" && path === "/staff/auth/login"));

            expect(routes.length).toBeGreaterThan(8);

            for (const [method, path] of routes) {
                const url = path.replace(/:\w+/g, "1");
                const res = await (request(server) as any)[method](url);

                expect({ route: `${method} ${path}`, status: res.status }).toEqual({ route: `${method} ${path}`, status: 401 });
            }
        });

        it("rejects a wrong password with the same answer as an unknown login", async () => {
            const wrong = await request(server).post("/staff/auth/login").send({ login: "admin", password: "nope-nope" }).expect(401);
            const unknown = await request(server).post("/staff/auth/login").send({ login: "ghost", password: "nope-nope" }).expect(401);

            expect(wrong.body).toEqual(unknown.body);
            expect(wrong.headers["set-cookie"]).toBeUndefined();
        });

        it("sets an HttpOnly SameSite=Strict cookie and describes the user", async () => {
            const res = await request(server).post("/staff/auth/login").send({ login: "CASHIER1", password: PASSWORD }).expect(200);
            const cookie: string = (res.headers["set-cookie"] as unknown as string[])[0];

            expect(cookie).toMatch(/^eq_staff_session=[\w-]{43};/);
            expect(cookie).toMatch(/HttpOnly/);
            expect(cookie).toMatch(/SameSite=Strict/);
            expect(res.body).toMatchObject({ login: "cashier1", role: "staff", scope: "branch", branchId: 1 });
            expect(res.body.permissions).toContain("orders.write");
        });

        it("logout ends the session", async () => {
            const cookie = await login("cashier1");

            await request(server).get("/staff/auth/me").set("Cookie", cookie).expect(200);
            await request(server).post("/staff/auth/logout").set("Cookie", cookie).expect(204);
            await request(server).get("/staff/auth/me").set("Cookie", cookie).expect(401);
        });

        it("a customer session is not a staff session", async () => {
            const created = await createOrder(cashier1Cookie);
            const token = created.body.receiptUrl.split("/").pop();

            await request(server).get("/staff/orders").set("Cookie", `eq_session=${token}`).expect(401);
            await request(server).get("/staff/orders").set("Cookie", `eq_staff_session=${token}`).expect(401);
        });
    });

    describe("branch scope", () => {
        it("a cashier creates orders in their own branch and can't target another", async () => {
            const own = await createOrder(cashier2Cookie);
            expect(own.body.branch.id).toBe(2);

            await request(server).post("/staff/orders").set("Cookie", cashier2Cookie).send({ branchId: 1, products: [] }).expect(403);
        });

        it("an admin must name the branch", async () => {
            await request(server).post("/staff/orders").set("Cookie", adminCookie).send({ products: [] }).expect(400);
            await createOrder(adminCookie, { branchId: 1, products: [] });
        });

        it("other branches' orders are invisible and untouchable", async () => {
            const foreign = await createOrder(cashier2Cookie);

            const list = await request(server).get("/staff/orders").set("Cookie", cashier1Cookie).query({ branchId: 2 }).expect(200);
            expect(list.body.length).toBeGreaterThan(0);
            expect(list.body.every((order: { branch: { id: number } }) => order.branch.id === 1)).toBe(true);

            await request(server)
                .put("/staff/orders")
                .set("Cookie", cashier1Cookie)
                .send({ id: foreign.body.id, status: "ready" })
                .expect(404);
            await request(server)
                .post("/staff/orders/qr-code")
                .set("Cookie", cashier1Cookie)
                .query({ orderId: foreign.body.id })
                .expect(404);
            await request(server)
                .put("/staff/orders")
                .set("Cookie", cashier2Cookie)
                .send({ id: foreign.body.id, status: "ready" })
                .expect(200);
        });

        it("cashiers can't manage products or accounts", async () => {
            await request(server).get("/staff/products").set("Cookie", cashier1Cookie).expect(200);
            await request(server).post("/staff/products").set("Cookie", cashier1Cookie).send({ name: "x", price: 1 }).expect(403);
            await request(server).get("/staff/users").set("Cookie", cashier1Cookie).expect(403);
        });
    });

    describe("accounts", () => {
        it("admin appoints a manager, the manager hires staff, the admin moves them", async () => {
            const login1 = `mgr${Date.now()}`;
            await request(server)
                .post("/staff/users")
                .set("Cookie", adminCookie)
                .send({ login: login1, name: "Manager", password: "manager-pass", role: "manager", branchId: 1 })
                .expect(201);
            const managerCookie = await login(login1, "manager-pass");

            // A manager can't appoint managers, nor hire into another branch
            await request(server)
                .post("/staff/users")
                .set("Cookie", managerCookie)
                .send({ login: `${login1}x`, name: "X", password: "manager-pass", role: "manager" })
                .expect(403);

            const hired = await request(server)
                .post("/staff/users")
                .set("Cookie", managerCookie)
                .send({ login: `${login1}s`, name: "Cook", password: "cook-password", role: "staff" })
                .expect(201);
            expect(hired.body).toMatchObject({ role: "staff", branchId: 1 });
            expect(hired.body.passwordHash).toBeUndefined();

            const cookCookie = await login(`${login1}s`, "cook-password");
            expect((await createOrder(cookCookie)).body.branch.id).toBe(1);

            // Moving to branch 2 applies to the very next request, without logging in again
            await request(server).patch(`/staff/users/${hired.body.id}`).set("Cookie", adminCookie).send({ branchId: 2 }).expect(200);
            expect((await createOrder(cookCookie)).body.branch.id).toBe(2);

            // ...and the cook is no longer the manager's to manage
            await request(server).patch(`/staff/users/${hired.body.id}`).set("Cookie", managerCookie).send({ name: "Y" }).expect(404);

            // Deactivation logs them out
            await request(server).patch(`/staff/users/${hired.body.id}`).set("Cookie", adminCookie).send({ isActive: false }).expect(200);
            await request(server).get("/staff/auth/me").set("Cookie", cookCookie).expect(401);
            await request(server)
                .post("/staff/auth/login")
                .send({ login: `${login1}s`, password: "cook-password" })
                .expect(401);
        });

        it("changing your own password needs the current one and logs out other sessions", async () => {
            const login1 = `pw${Date.now()}`;
            await request(server)
                .post("/staff/users")
                .set("Cookie", adminCookie)
                .send({ login: login1, name: "P", password: "first-pass", role: "staff", branchId: 1 })
                .expect(201);
            const browserA = await login(login1, "first-pass");
            const browserB = await login(login1, "first-pass");

            await request(server)
                .post("/staff/auth/password")
                .set("Cookie", browserA)
                .send({ currentPassword: "wrong-pass", newPassword: "second-pass" })
                .expect(400);
            await request(server)
                .post("/staff/auth/password")
                .set("Cookie", browserA)
                .send({ currentPassword: "first-pass", newPassword: "second-pass" })
                .expect(204);

            await request(server).get("/staff/auth/me").set("Cookie", browserA).expect(200);
            await request(server).get("/staff/auth/me").set("Cookie", browserB).expect(401);
            await login(login1, "second-pass");
        });
    });

    describe("customer flow", () => {
        it("customer endpoints reject requests without a session", async () => {
            await request(server).get("/orders").expect(401);
            await request(server).get("/branches").query({ id: 1 }).expect(401);
            await request(server).get("/customer/order").expect(401);
            await request(server).get("/customer/order").set("Cookie", "eq_session=forged").expect(401);
        });

        it("an unknown receipt redirects to the error page without a cookie", async () => {
            const res = await request(server).get("/r/unknown-token").expect(302);

            expect(res.headers.location).toBe("/scan-error?reason=not_found");
            expect(res.headers["set-cookie"]).toBeUndefined();
        });

        it("receipt → cookie → order, and the token hash never leaves the server", async () => {
            const created = await createOrder(cashier1Cookie);

            expect(created.body.claimTokenHash).toBeUndefined();
            expect(created.body.receiptUrl).toMatch(/^http:\/\/localhost:5000\/api\/r\/[\w-]{22}$/);

            const token = created.body.receiptUrl.split("/").pop();
            const claim = await request(server).get(`/r/${token}`).expect(302);

            expect(claim.headers.location).toBe("/order");
            const cookie: string = (claim.headers["set-cookie"] as unknown as string[])[0];
            expect(cookie).toMatch(/^eq_session=/);
            expect(cookie).toMatch(/HttpOnly/);
            expect(cookie).toMatch(/SameSite=Lax/);

            const order = await request(server).get("/customer/order").set("Cookie", cookie.split(";")[0]).expect(200);
            expect(order.body).toMatchObject({ orderId: created.body.id, branchId: 1, status: "pending" });

            await request(server).get("/orders").set("Cookie", cookie.split(";")[0]).expect(200);

            const staffList = await request(server)
                .get("/staff/orders")
                .set("Cookie", cashier1Cookie)
                .query({ id: created.body.id })
                .expect(200);
            expect(staffList.body[0].claimTokenHash).toBeUndefined();
        });

        it("a customer sees only their own branch: its queue and its details", async () => {
            const own = await createOrder(cashier1Cookie);
            const other = await createOrder(cashier2Cookie);
            const cookie = await claimReceipt(own.body.receiptUrl);

            const queue = await request(server).get("/orders").set("Cookie", cookie).expect(200);
            const listed = [...queue.body.inProgress, ...queue.body.ready];
            expect(listed).toContain(String(own.body.id));
            expect(listed).not.toContain(String(other.body.id));

            const branch = await request(server).get("/branches").set("Cookie", cookie).query({ id: 1 }).expect(200);
            expect(branch.body).toMatchObject({ id: 1, name: "e2e branch 1" });
            await request(server).get("/branches").set("Cookie", cookie).expect(200);
            await request(server).get("/branches").set("Cookie", cookie).query({ id: 2 }).expect(404);
        });

        it("reissuing the QR invalidates the printed receipt", async () => {
            const created = await createOrder(cashier1Cookie);
            const oldToken = created.body.receiptUrl.split("/").pop();

            const reissued = await request(server)
                .post("/staff/orders/qr-code")
                .set("Cookie", cashier1Cookie)
                .query({ orderId: created.body.id })
                .expect(200);
            expect(reissued.body).toMatchObject({ orderId: created.body.id, qrCode: expect.stringMatching(/^data:image\/png;base64,/) });

            expect((await request(server).get(`/r/${oldToken}`)).headers.location).toBe("/scan-error?reason=not_found");
            expect((await request(server).get(`/r/${reissued.body.url.split("/").pop()}`)).headers.location).toBe("/order");
        });
    });

    describe("execution time", () => {
        it("delivering an order keeps its readyAt", async () => {
            const created = await createOrder(cashier1Cookie);
            const setStatus = (status: string) =>
                request(server).put("/staff/orders").set("Cookie", cashier1Cookie).send({ id: created.body.id, status }).expect(200);

            await setStatus("ready");
            await setStatus("delivered");

            const [order] = (await request(server).get("/staff/orders").set("Cookie", cashier1Cookie).query({ id: created.body.id }).expect(200))
                .body;
            expect(order).toMatchObject({ status: "delivered", readyAt: expect.any(String), deliveredAt: expect.any(String) });
        });

        it("counts today's delivered orders, not only the ones still ready", async () => {
            // A branch of its own, so other tests' orders don't change the average
            const dataSource = app.get(DataSource);
            const branch = { id: 3, name: "e2e branch 3", address: "e2e", description: "e2e", defaultOrderExecutionTime: 30 };
            await dataSource.getRepository(Branch).save(branch);
            await dataSource.getRepository(Order).delete({ branch: { id: 3 } });

            const minute = (n: number) => new Date(startOfToday().getTime() + n * 60_000);
            await dataSource.getRepository(Order).save([
                { status: "delivered", branch, products: [], createdAt: minute(60), readyAt: minute(66), deliveredAt: minute(70) },
                { status: "ready", branch, products: [], createdAt: minute(60), readyAt: minute(68) },
                { status: "inProgress", branch, products: [], createdAt: minute(60) },
            ]);

            await expect(app.get(ExecutionTimeService).getAverage(branch)).resolves.toBe(7);
        });
    });

    describe("sockets", () => {
        const connect = (namespace: string, cookie?: string, onConnect?: (socket: ReturnType<typeof io>) => Promise<string>) =>
            new Promise<string>((resolve) => {
                const { port } = server.address() as AddressInfo;
                const socket = io(`http://localhost:${port}/${namespace}`, {
                    transports: ["websocket"],
                    extraHeaders: cookie ? { Cookie: cookie } : {},
                    reconnection: false,
                });

                socket.on("connect", async () => {
                    const result = onConnect ? await onConnect(socket) : "connected";
                    socket.close();
                    resolve(result);
                });
                socket.on("connect_error", (error) => {
                    socket.close();
                    resolve(error.message);
                });
            });

        it("/customers rejects a handshake without a valid session", async () => {
            await expect(connect("customers")).resolves.toBe("unauthorized");
            await expect(connect("customers", "eq_session=forged")).resolves.toBe("unauthorized");
        });

        it("/customers accepts a handshake with the receipt session cookie", async () => {
            const created = await createOrder(cashier1Cookie);
            const token = created.body.receiptUrl.split("/").pop();

            await expect(connect("customers", `eq_session=${token}`)).resolves.toBe("connected");
        });

        /** The first `event` payload one socket gets within 1.5 s ("nothing" otherwise). */
        const firstPush = (namespace: string, cookie: string, event: string) =>
            connect(namespace, cookie, async (socket) => {
                const pushed = new Promise<string>((resolve) => {
                    socket.on(event, (payload: unknown) => resolve(JSON.stringify(payload)));
                    setTimeout(() => resolve("nothing"), 1500);
                });
                // Wait until the socket is in its rooms before the push is triggered
                await new Promise((resolve) => setTimeout(resolve, 200));
                return pushed;
            });

        it("/customers pushes a branch's queue only to that branch", async () => {
            const branch1Cookie = await claimReceipt((await createOrder(cashier1Cookie)).body.receiptUrl);
            const branch2Order = await createOrder(cashier2Cookie);
            const branch2Cookie = await claimReceipt(branch2Order.body.receiptUrl);

            const branch1 = firstPush("customers", branch1Cookie, "customer.orders.updated");
            const branch2 = firstPush("customers", branch2Cookie, "customer.orders.updated");
            await new Promise((resolve) => setTimeout(resolve, 300));
            const created = await createOrder(cashier1Cookie);

            const branch1Queue = JSON.parse(await branch1);
            expect(branch1Queue.inProgress).toContain(String(created.body.id));
            expect(branch1Queue.inProgress).not.toContain(String(branch2Order.body.id));
            await expect(branch2).resolves.toBe("nothing");
        });

        it("/customers gets the execution time of its branch", async () => {
            const cookie = await claimReceipt((await createOrder(cashier1Cookie)).body.receiptUrl);

            const pushed = firstPush("customers", cookie, "customer.orders.executionTimeChanged");
            await new Promise((resolve) => setTimeout(resolve, 300));
            await app.get(ExecutionTimeTask).publishExecutionTimes();

            expect(Number(await pushed)).toBeGreaterThan(0);
        });

        it("/admin needs a staff session", async () => {
            await expect(connect("admin")).resolves.toBe("unauthorized");
            await expect(connect("admin", "eq_staff_session=forged")).resolves.toBe("unauthorized");
            await expect(connect("admin", cashier1Cookie)).resolves.toBe("connected");
        });

        it("/admin pushes a branch's orders only to that branch", async () => {
            const received = (cookie: string) =>
                connect("admin", cookie, async (socket) => {
                    const event = new Promise<string>((resolve) => {
                        socket.on("staff.orders.updated", (orders: { id: number }[]) => resolve(`orders:${orders.length > 0}`));
                        setTimeout(() => resolve("nothing"), 1500);
                    });
                    // Wait until both sockets are in their rooms before creating the order
                    await new Promise((resolve) => setTimeout(resolve, 200));
                    return event;
                });

            const branch1 = received(cashier1Cookie);
            const branch2 = received(cashier2Cookie);
            await new Promise((resolve) => setTimeout(resolve, 100));
            await createOrder(cashier1Cookie);

            await expect(branch1).resolves.toBe("orders:true");
            await expect(branch2).resolves.toBe("nothing");
        });

        it("/admin lets only global roles pick a branch", async () => {
            const join = (socket: ReturnType<typeof io>) => socket.emitWithAck("staff.user.join", { branchId: 2 });

            await expect(connect("admin", cashier1Cookie, join)).resolves.toBe("forbidden");
            await expect(connect("admin", adminCookie, join)).resolves.toBe("ok");
        });
    });
});
