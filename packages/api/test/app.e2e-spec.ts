import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";

// Smoke tests against the full AppModule and a real Postgres (see e2e-env.ts).
describe("API (e2e)", () => {
    let app: INestApplication;

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });

    it("GET /branches without ?id is rejected by validation", () => {
        return request(app.getHttpServer()).get("/branches").expect(400);
    });

    it("GET /orders without a token is rejected", () => {
        return request(app.getHttpServer()).get("/orders").expect(401);
    });

    it("identify → token → GET /orders", async () => {
        const auth = await request(app.getHttpServer())
            .post("/customer/auth/identify")
            .send({ hash: "e2e-hash" })
            .expect(201);

        expect(typeof auth.body.access_token).toBe("string");

        await request(app.getHttpServer())
            .get("/orders")
            .set("Authorization", `Bearer ${auth.body.access_token}`)
            .expect(200);
    });
});
