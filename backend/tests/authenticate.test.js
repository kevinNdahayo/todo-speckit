/**
 * Feature 1 — User Authentication & Session Management
 * Spec: features/feature-1-user-auth.md
 *
 * Exercises the `authenticate` middleware. Feature 1 ships no data endpoints yet, so
 * a probe route behind `authenticate` stands in for protected APIs until Feature 2
 * adds GET /todo/lists.
 */
import express from "express";
import request from "supertest";
import app from "../server.js";
import db from "../app/models/index.js";
import { authenticate } from "../app/authorization/authorization.js";
import { syncTestDatabase, closeDatabase, registerUser, bearer } from "./helpers.js";

const probe = express();
probe.get("/protected", [authenticate], (req, res) => res.send({ userId: req.user.id }));

beforeEach(async () => {
  await syncTestDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe("Feature 1 — authenticate middleware", () => {
  describe("US-1.3 — Stay signed in across page loads", () => {
    it("API request includes session token", async () => {
      const user = await registerUser();

      const withToken = await request(probe).get("/protected").set(bearer(user));
      const withoutBearerScheme = await request(probe).get("/protected").set("Authorization", user.token);

      expect(withToken.status).toBe(200);
      expect(withoutBearerScheme.status).toBe(401);
    });

    it("Protected API request succeeds with a valid session", async () => {
      const userA = await registerUser();
      const userB = await registerUser();

      const resA = await request(probe).get("/protected").set(bearer(userA));
      const resB = await request(probe).get("/protected").set(bearer(userB));

      expect(resA.status).toBe(200);
      expect(resA.body).toEqual({ userId: userA.userId });
      expect(resB.body).toEqual({ userId: userB.userId });
    });

    it("Expired or invalid session token", async () => {
      const user = await registerUser();

      const forged = await request(probe).get("/protected").set("Authorization", "Bearer not-a-real-token");
      expect(forged.status).toBe(401);
      expect(forged.body.message).toMatch(/Unauthorized/);

      await db.session.update({ expirationDate: new Date(Date.now() - 1000) }, { where: { userId: user.userId } });
      const expired = await request(probe).get("/protected").set(bearer(user));
      expect(expired.status).toBe(401);
      expect(expired.body.message).toMatch(/Unauthorized/);
    });
  });

  describe("US-1.5 — Block unauthenticated access", () => {
    it("Unauthenticated user accesses a protected route", async () => {
      const probeRes = await request(probe).get("/protected");
      const logoutRes = await request(app).post("/todo/logout");

      for (const res of [probeRes, logoutRes]) {
        expect(res.status).toBe(401);
        expect(res.body.message).toMatch(/Unauthorized/);
      }
    });
  });
});
