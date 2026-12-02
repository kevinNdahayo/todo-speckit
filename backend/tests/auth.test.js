/**
 * Feature 1 — User Authentication & Session Management
 * Spec: features/feature-1-user-auth.md
 */
import request from "supertest";
import app from "../server.js";
import db from "../app/models/index.js";
import { syncTestDatabase, closeDatabase, userFields, registerUser, bearer } from "./helpers.js";

beforeEach(async () => {
  await syncTestDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe("Feature 1 — Auth API", () => {
  describe("US-1.1 — Register an account", () => {
    it("User registers with valid information", async () => {
      const body = userFields({ username: "  JDoe ", email: "jane@example.com" });
      const res = await request(app).post("/todo/register").send(body);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        username: "jdoe",
        email: "jane@example.com",
        fName: "Jane",
        lName: "Doe",
        role: "worker",
      });
      expect(Number.isInteger(res.body.userId)).toBe(true);
      expect(typeof res.body.token).toBe("string");
      expect(res.body).not.toHaveProperty("password");

      const stored = await db.user.unscoped().findByPk(res.body.userId);
      expect(stored.password).not.toBe(body.password);
      expect(stored.password).toMatch(/^\$2[aby]\$10\$/);

      const session = await db.session.findOne({ where: { token: res.body.token } });
      expect(session.userId).toBe(res.body.userId);
      const ttlHours = (new Date(session.expirationDate) - Date.now()) / 3600000;
      expect(ttlHours).toBeGreaterThan(23.9);
      expect(ttlHours).toBeLessThanOrEqual(24);
    });

    it("User submits registration with missing email", async () => {
      for (const email of [undefined, "", "   "]) {
        const res = await request(app).post("/todo/register").send(userFields({ email }));
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: "Email is required." });
      }
      expect(await db.user.count()).toBe(0);
    });

    it("User submits registration with invalid email format", async () => {
      const res = await request(app).post("/todo/register").send(userFields({ email: "notanemail" }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Enter a valid email address." });
      expect(await db.user.count()).toBe(0);
    });

    it("User submits registration with missing username", async () => {
      const res = await request(app).post("/todo/register").send(userFields({ username: "  " }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Username is required." });
    });

    it("User submits registration with password too short", async () => {
      const res = await request(app).post("/todo/register").send(userFields({ password: "short12" }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Password must be at least 8 characters." });
      expect(await db.user.count()).toBe(0);
    });

    it("User registers with a duplicate username", async () => {
      await registerUser({ username: "jdoe" });
      const res = await request(app).post("/todo/register").send(userFields({ username: "JDOE" }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Username is already taken." });
      expect(await db.user.count()).toBe(1);
    });

    it("User registers with a duplicate email", async () => {
      await registerUser({ email: "jane@example.com" });
      const res = await request(app).post("/todo/register").send(userFields({ email: "jane@example.com" }));
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Email is already registered." });
      expect(await db.user.count()).toBe(1);
    });
  });

  describe("US-1.2 — Sign in", () => {
    it("User signs in with valid credentials", async () => {
      const registered = await registerUser({ username: "jdoe", password: "correct-horse" });

      const res = await request(app).post("/todo/login").send({ username: " JDoe ", password: "correct-horse" });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ userId: registered.userId, username: "jdoe", role: "worker" });
      expect(typeof res.body.token).toBe("string");
      expect(res.body).not.toHaveProperty("password");
      // FR-006 — the still-valid session from registration is reused
      expect(res.body.token).toBe(registered.token);
      expect(await db.session.count({ where: { userId: registered.userId } })).toBe(1);
    });

    it("User signs in with invalid password", async () => {
      await registerUser({ username: "jdoe" });

      const wrongPassword = await request(app).post("/todo/login").send({ username: "jdoe", password: "wrong-password" });
      const unknownUser = await request(app).post("/todo/login").send({ username: "nobody", password: "wrong-password" });

      for (const res of [wrongPassword, unknownUser]) {
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ message: "Invalid username or password." });
      }
    });

    it("User signs in with missing username", async () => {
      const res = await request(app).post("/todo/login").send({ username: "  ", password: "password123" });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Username is required." });
    });

    it("User signs in with missing password", async () => {
      await registerUser({ username: "jdoe" });
      const res = await request(app).post("/todo/login").send({ username: "jdoe" });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Password is required." });
    });

    it("issues a new session when the previous one has expired", async () => {
      const registered = await registerUser({ username: "jdoe", password: "password123" });
      await db.session.update({ expirationDate: new Date(Date.now() - 1000) }, { where: { userId: registered.userId } });

      const res = await request(app).post("/todo/login").send({ username: "jdoe", password: "password123" });

      expect(res.status).toBe(200);
      expect(res.body.token).not.toBe(registered.token);
      expect(await db.session.count({ where: { userId: registered.userId } })).toBe(2);
    });
  });

  describe("US-1.4 — Sign out", () => {
    it("User signs out", async () => {
      const user = await registerUser();

      const res = await request(app).post("/todo/logout").set(bearer(user));
      expect(res.status).toBe(200);

      expect(await db.session.findOne({ where: { token: user.token } })).toBeNull();
      const reuse = await request(app).post("/todo/logout").set(bearer(user));
      expect(reuse.status).toBe(401);
    });
  });
});
