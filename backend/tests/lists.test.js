/**
 * Feature 2 — Todo List Management
 * Spec: features/feature-2-todo-list-management.md
 */
import request from "supertest";
import app from "../server.js";
import db from "../app/models/index.js";
import { syncTestDatabase, closeDatabase, registerUser, bearer, createList } from "./helpers.js";

let userA;
let userB;

beforeEach(async () => {
  await syncTestDatabase();
  userA = await registerUser({ username: "usera" });
  userB = await registerUser({ username: "userb" });
});

afterAll(async () => {
  await closeDatabase();
});

describe("Feature 2 — Lists API", () => {
  describe("US-2.1 — Create todo lists", () => {
    it("User creates a new list", async () => {
      const res = await request(app).post("/todo/lists").set(bearer(userA)).send({ name: "  Groceries  " });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ name: "Groceries", userId: userA.userId });
      expect(Number.isInteger(res.body.id)).toBe(true);
      const stored = await db.list.findByPk(res.body.id);
      expect(stored.name).toBe("Groceries");
    });

    it("User creates a list with an empty name", async () => {
      for (const name of [undefined, "", "    "]) {
        const res = await request(app).post("/todo/lists").set(bearer(userA)).send({ name });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: "List name is required." });
      }
      expect(await db.list.count()).toBe(0);
    });

    it("User creates a list with a name that is too long", async () => {
      const tooLong = await request(app).post("/todo/lists").set(bearer(userA)).send({ name: "x".repeat(101) });
      expect(tooLong.status).toBe(400);
      expect(tooLong.body).toEqual({ message: "List name must be 100 characters or fewer." });

      const atLimit = await request(app).post("/todo/lists").set(bearer(userA)).send({ name: "x".repeat(100) });
      expect(atLimit.status).toBe(201);
      expect(await db.list.count()).toBe(1);
    });
  });

  describe("US-2.2 — View my lists", () => {
    it("Dashboard loads with existing lists", async () => {
      await createList(userA, "Work");
      await createList(userA, "Personal");

      const res = await request(app).get("/todo/lists").set(bearer(userA));

      expect(res.status).toBe(200);
      // FR-006 — alphabetical by name
      expect(res.body.map((l) => l.name)).toEqual(["Personal", "Work"]);
    });

    it("User cannot see another user's lists", async () => {
      await createList(userA, "Mine");
      await createList(userB, "Secret Project");

      const res = await request(app).get("/todo/lists").set(bearer(userA));

      expect(res.status).toBe(200);
      expect(res.body.map((l) => l.name)).toEqual(["Mine"]);
      expect(res.body.every((l) => l.userId === userA.userId)).toBe(true);
    });
  });

  describe("US-2.4 — Rename and delete lists", () => {
    it("User renames a list", async () => {
      const list = await createList(userA, "Groceries");

      const res = await request(app).put(`/todo/lists/${list.id}`).set(bearer(userA)).send({ name: " Shopping " });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: list.id, name: "Shopping", userId: userA.userId });
      expect((await db.list.findByPk(list.id)).name).toBe("Shopping");

      const empty = await request(app).put(`/todo/lists/${list.id}`).set(bearer(userA)).send({ name: " " });
      expect(empty.status).toBe(400);
      const badId = await request(app).put("/todo/lists/abc").set(bearer(userA)).send({ name: "X" });
      expect(badId.status).toBe(400);
    });

    it("User deletes a list", async () => {
      const list = await createList(userA, "Groceries");

      const res = await request(app).delete(`/todo/lists/${list.id}`).set(bearer(userA));

      expect([200, 204]).toContain(res.status);
      expect(await db.list.findByPk(list.id)).toBeNull();
      const again = await request(app).delete(`/todo/lists/${list.id}`).set(bearer(userA));
      expect(again.status).toBe(404);
    });
  });

  describe("US-2.5 — Private lists only", () => {
    it("User attempts to rename another user's list", async () => {
      const list = await createList(userB, "B's list");

      const res = await request(app).put(`/todo/lists/${list.id}`).set(bearer(userA)).send({ name: "Hijacked" });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `List with id=${list.id} not found.` });
      expect((await db.list.findByPk(list.id)).name).toBe("B's list");
    });

    it("User attempts to delete another user's list", async () => {
      const list = await createList(userB, "B's list");

      const res = await request(app).delete(`/todo/lists/${list.id}`).set(bearer(userA));

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `List with id=${list.id} not found.` });
      expect(await db.list.findByPk(list.id)).not.toBeNull();
    });

    it("Client cannot assign a list to another user on create", async () => {
      const res = await request(app)
        .post("/todo/lists")
        .set(bearer(userA))
        .send({ name: "Groceries", userId: userB.userId });

      expect(res.status).toBe(201);
      expect(res.body.userId).toBe(userA.userId);
      expect((await db.list.findByPk(res.body.id)).userId).toBe(userA.userId);
    });

    it("Unauthenticated API request to lists", async () => {
      const noToken = await request(app).get("/todo/lists");
      const badToken = await request(app).post("/todo/lists").set("Authorization", "Bearer nope").send({ name: "X" });

      for (const res of [noToken, badToken]) {
        expect(res.status).toBe(401);
        expect(res.body.message).toMatch(/Unauthorized/);
      }
      expect(await db.list.count()).toBe(0);
    });
  });
});
