/**
 * Feature 4 — User Profile Management
 * Spec: features/feature-4-user-profile-management.md
 */
import bcrypt from "bcryptjs";
import request from "supertest";
import app from "../server.js";
import db from "../app/models/index.js";
import { syncTestDatabase, closeDatabase, registerUser, bearer } from "./helpers.js";

let userA;
let userB;

const profileOf = (user, overrides = {}) => ({
  fName: user.fName,
  lName: user.lName,
  email: user.email,
  username: user.username,
  ...overrides,
});

beforeEach(async () => {
  await syncTestDatabase();
  userA = await registerUser({ username: "usera", email: "a@example.com", password: "original-pass" });
  userB = await registerUser({ username: "userb", email: "b@example.com", fName: "Bob", lName: "Builder" });
});

afterAll(async () => {
  await closeDatabase();
});

describe("Feature 4 — Users API", () => {
  describe("US-4.2 — Edit profile", () => {
    it("User saves profile changes", async () => {
      const res = await request(app)
        .put(`/todo/users/${userA.userId}`)
        .set(bearer(userA))
        .send({ fName: " Alice ", lName: "Smith", email: "alice@example.com", username: " Alice ", role: "admin" });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: userA.userId,
        fName: "Alice",
        lName: "Smith",
        email: "alice@example.com",
        username: "alice",
        role: "worker",
      });
      expect(res.body).not.toHaveProperty("password");

      const stored = await db.user.unscoped().findByPk(userA.userId);
      expect(stored.username).toBe("alice");
      expect(stored.role).toBe("worker");
      // password omitted → unchanged
      expect(await bcrypt.compare("original-pass", stored.password)).toBe(true);
    });

    it("updates the password hash when a valid new password is sent", async () => {
      const res = await request(app)
        .put(`/todo/users/${userA.userId}`)
        .set(bearer(userA))
        .send(profileOf(userA, { password: "brand-new-pass" }));

      expect(res.status).toBe(200);
      const stored = await db.user.unscoped().findByPk(userA.userId);
      expect(stored.password).toMatch(/^\$2[aby]\$10\$/);
      expect(await bcrypt.compare("brand-new-pass", stored.password)).toBe(true);

      const login = await request(app).post("/todo/login").send({ username: "usera", password: "brand-new-pass" });
      expect(login.status).toBe(200);
    });

    it("User fetches their own profile", async () => {
      const res = await request(app).get(`/todo/users/${userA.userId}`).set(bearer(userA));

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: userA.userId,
        fName: "Jane",
        lName: "Doe",
        email: "a@example.com",
        username: "usera",
        role: "worker",
      });
      expect(res.body).not.toHaveProperty("password");
    });

    it("User attempts to fetch another user's profile", async () => {
      const res = await request(app).get(`/todo/users/${userB.userId}`).set(bearer(userA));

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `User with id=${userB.userId} not found.` });
    });

    it("User attempts to update another user's profile", async () => {
      const res = await request(app)
        .put(`/todo/users/${userB.userId}`)
        .set(bearer(userA))
        .send(profileOf(userB, { fName: "Hacked" }));

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `User with id=${userB.userId} not found.` });
      expect((await db.user.findByPk(userB.userId)).fName).toBe("Bob");
    });

    it("Unauthenticated profile API request", async () => {
      const res = await request(app).get("/todo/users/1");

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/Unauthorized/);
    });

    it("Profile update rejects a password that is too short", async () => {
      const res = await request(app).put(`/todo/users/${userA.userId}`).set(bearer(userA)).send({ password: "short" });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Password must be at least 8 characters." });
      const stored = await db.user.unscoped().findByPk(userA.userId);
      expect(await bcrypt.compare("original-pass", stored.password)).toBe(true);
    });

    it("Profile update rejects missing required fields", async () => {
      const res = await request(app)
        .put(`/todo/users/${userA.userId}`)
        .set(bearer(userA))
        .send(profileOf(userA, { fName: "   ", lName: "Changed" }));

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "First name is required." });
      const stored = await db.user.findByPk(userA.userId);
      expect(stored.fName).toBe("Jane");
      expect(stored.lName).toBe("Doe");
    });

    it("Profile update rejects a duplicate username", async () => {
      const res = await request(app)
        .put(`/todo/users/${userA.userId}`)
        .set(bearer(userA))
        .send(profileOf(userA, { username: "UserB" }));

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Username is already taken." });
      expect((await db.user.findByPk(userB.userId)).username).toBe("userb");
      expect((await db.user.findByPk(userA.userId)).username).toBe("usera");
    });

    it("Profile update rejects a duplicate email", async () => {
      const res = await request(app)
        .put(`/todo/users/${userA.userId}`)
        .set(bearer(userA))
        .send(profileOf(userA, { email: "b@example.com" }));

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: "Email is already registered." });
      expect((await db.user.findByPk(userB.userId)).email).toBe("b@example.com");
      expect((await db.user.findByPk(userA.userId)).email).toBe("a@example.com");
    });

    it("Unauthenticated profile update API request", async () => {
      const res = await request(app).put(`/todo/users/${userA.userId}`).send(profileOf(userA, { fName: "Nope" }));

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/Unauthorized/);
      expect((await db.user.findByPk(userA.userId)).fName).toBe("Jane");
    });
  });
});
