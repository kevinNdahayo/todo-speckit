/**
 * Feature 3 — Todo List Item Management
 * Spec: features/feature-3-todo-list-item-management.md
 *
 * Feature 5 — Todo Due Date
 * Spec: features/feature-5-todo-due-date.md
 */
import request from "supertest";
import app from "../server.js";
import db from "../app/models/index.js";
import { syncTestDatabase, closeDatabase, registerUser, bearer, createList, createTodo } from "./helpers.js";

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

describe("Feature 3 — Todo API", () => {
  describe("US-3.1 — Add tasks to a list", () => {
    it("User adds a todo to a list via dialog", async () => {
      const groceries = await createList(userA, "Groceries");

      const res = await request(app)
        .post(`/todo/lists/${groceries.id}/todos`)
        .set(bearer(userA))
        .send({ title: "  Buy milk  " });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        title: "Buy milk",
        completed: false,
        userId: userA.userId,
        listId: groceries.id,
      });
      const stored = await db.todo.findByPk(res.body.id);
      expect(stored.title).toBe("Buy milk");
      expect(stored.completed).toBe(false);
    });

    it("User adds a todo with an empty title", async () => {
      const list = await createList(userA, "Groceries");

      for (const title of [undefined, "", "   "]) {
        const res = await request(app).post(`/todo/lists/${list.id}/todos`).set(bearer(userA)).send({ title });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: "Todo title is required." });
      }

      const tooLong = await request(app)
        .post(`/todo/lists/${list.id}/todos`)
        .set(bearer(userA))
        .send({ title: "x".repeat(256) });
      expect(tooLong.status).toBe(400);
      expect(tooLong.body).toEqual({ message: "Todo title must be 255 characters or fewer." });

      expect(await db.todo.count()).toBe(0);
    });
  });

  describe("US-3.2 — View tasks in a list", () => {
    it("User only sees their own todos when opening items", async () => {
      const myWork = await createList(userA, "Work");
      const theirWork = await createList(userB, "Work");
      await createTodo(userA, myWork.id, "My task");
      await createTodo(userB, theirWork.id, "Their task");

      const res = await request(app).get(`/todo/lists/${myWork.id}/todos`).set(bearer(userA));

      expect(res.status).toBe(200);
      expect(res.body.map((t) => t.title)).toEqual(["My task"]);
    });

    it("returns todos incomplete first, then oldest first", async () => {
      const list = await createList(userA, "Work");
      const first = await createTodo(userA, list.id, "First");
      await createTodo(userA, list.id, "Second");
      await createTodo(userA, list.id, "Third");
      await request(app).put(`/todo/todos/${first.id}`).set(bearer(userA)).send({ completed: true });

      const res = await request(app).get(`/todo/lists/${list.id}/todos`).set(bearer(userA));

      expect(res.body.map((t) => t.title)).toEqual(["Second", "Third", "First"]);
    });
  });

  describe("US-3.3 — Complete tasks", () => {
    it("User marks a todo as complete", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk");

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ completed: true });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: todo.id, completed: true, title: "Buy milk" });
      expect((await db.todo.findByPk(todo.id)).completed).toBe(true);

      const bad = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ completed: "yes" });
      expect(bad.status).toBe(400);
    });

    it("User marks a completed todo as incomplete", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk");
      await db.todo.update({ completed: true }, { where: { id: todo.id } });

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ completed: false });

      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(false);
      expect((await db.todo.findByPk(todo.id)).completed).toBe(false);
    });
  });

  describe("US-3.4 — Edit and remove tasks", () => {
    it("User edits a todo title", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk");

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ title: " Buy oat milk " });

      expect(res.status).toBe(200);
      expect(res.body.title).toBe("Buy oat milk");
      expect((await db.todo.findByPk(todo.id)).title).toBe("Buy oat milk");

      const empty = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ title: "  " });
      expect(empty.status).toBe(400);
      expect((await db.todo.findByPk(todo.id)).title).toBe("Buy oat milk");
    });

    it("User deletes a todo", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk");

      const res = await request(app).delete(`/todo/todos/${todo.id}`).set(bearer(userA));

      expect([200, 204]).toContain(res.status);
      expect(await db.todo.findByPk(todo.id)).toBeNull();
    });
  });

  describe("US-3.5 — Private items only", () => {
    it("User cannot read todos in another user's list", async () => {
      const secret = await createList(userB, "Secret");
      await createTodo(userB, secret.id, "Hidden task");

      const res = await request(app).get(`/todo/lists/${secret.id}/todos`).set(bearer(userA));

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `List with id=${secret.id} not found.` });
      expect(JSON.stringify(res.body)).not.toContain("Hidden task");
    });

    it("User attempts to add a todo to another user's list", async () => {
      const list = await createList(userB, "B's list");

      const res = await request(app)
        .post(`/todo/lists/${list.id}/todos`)
        .set(bearer(userA))
        .send({ title: "Intruder task" });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `List with id=${list.id} not found.` });
      expect(await db.todo.count({ where: { listId: list.id } })).toBe(0);
    });

    it("User attempts to rename another user's todo", async () => {
      const list = await createList(userB, "B's list");
      const todo = await createTodo(userB, list.id, "B's task");

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ title: "Hijacked" });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `Todo with id=${todo.id} not found.` });
      expect((await db.todo.findByPk(todo.id)).title).toBe("B's task");
    });

    it("User attempts to delete another user's todo", async () => {
      const list = await createList(userB, "B's list");
      const todo = await createTodo(userB, list.id, "B's task");

      const res = await request(app).delete(`/todo/todos/${todo.id}`).set(bearer(userA));

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `Todo with id=${todo.id} not found.` });
      expect(await db.todo.findByPk(todo.id)).not.toBeNull();
    });

    it("Client cannot assign a todo to another user on create", async () => {
      const groceries = await createList(userA, "Groceries");
      const otherList = await createList(userB, "Other");

      const res = await request(app)
        .post(`/todo/lists/${groceries.id}/todos`)
        .set(bearer(userA))
        .send({ title: "Buy milk", userId: userB.userId, listId: otherList.id, completed: true });

      expect(res.status).toBe(201);
      expect(res.body.userId).toBe(userA.userId);
      expect(res.body.listId).toBe(groceries.id);
      expect(res.body.completed).toBe(false);
      const stored = await db.todo.findByPk(res.body.id);
      expect(stored.userId).toBe(userA.userId);
    });

    it("Unauthenticated API request for todos", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk");

      const responses = [
        await request(app).get("/todo/lists/1/todos"),
        await request(app).post(`/todo/lists/${list.id}/todos`).send({ title: "X" }),
        await request(app).put(`/todo/todos/${todo.id}`).send({ title: "X" }),
        await request(app).delete(`/todo/todos/${todo.id}`),
      ];

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.message).toMatch(/Unauthorized/);
      }
      expect((await db.todo.findByPk(todo.id)).title).toBe("Buy milk");
    });
  });

  describe("US-3.6 — Lists carry their items", () => {
    it("Deleting a list removes its todos", async () => {
      const groceries = await createList(userA, "Groceries");
      const keep = await createList(userA, "Keep");
      await createTodo(userA, groceries.id, "Buy milk");
      await createTodo(userA, groceries.id, "Buy eggs");
      await createTodo(userA, keep.id, "Unrelated");

      const res = await request(app).delete(`/todo/lists/${groceries.id}`).set(bearer(userA));

      expect(res.status).toBe(200);
      expect(await db.todo.count({ where: { listId: groceries.id } })).toBe(0);
      expect(await db.todo.count({ where: { listId: keep.id } })).toBe(1);
      const after = await request(app).get(`/todo/lists/${groceries.id}/todos`).set(bearer(userA));
      expect(after.status).toBe(404);
    });
  });
});

describe("Feature 5 — Todo due date API", () => {
  describe("US-5.1 — Set a due date when creating a todo", () => {
    it("User adds a todo with a due date", async () => {
      const list = await createList(userA, "Groceries");

      const res = await request(app)
        .post(`/todo/lists/${list.id}/todos`)
        .set(bearer(userA))
        .send({ title: "Buy milk", dueDate: "2026-07-15" });

      expect(res.status).toBe(201);
      expect(res.body.dueDate).toBe("2026-07-15");
      const listed = await request(app).get(`/todo/lists/${list.id}/todos`).set(bearer(userA));
      expect(listed.body[0].dueDate).toBe("2026-07-15");
    });

    it("User adds a todo without a due date", async () => {
      const list = await createList(userA, "Groceries");

      const omitted = await request(app).post(`/todo/lists/${list.id}/todos`).set(bearer(userA)).send({ title: "A" });
      const explicitNull = await request(app)
        .post(`/todo/lists/${list.id}/todos`)
        .set(bearer(userA))
        .send({ title: "B", dueDate: null });

      for (const res of [omitted, explicitNull]) {
        expect(res.status).toBe(201);
        expect(res.body.dueDate).toBeNull();
      }
    });

    it("API rejects an invalid due date on create", async () => {
      const list = await createList(userA, "Groceries");

      for (const dueDate of ["not-a-date", "2026-02-30", "07/15/2026", "", 20260715]) {
        const res = await request(app)
          .post(`/todo/lists/${list.id}/todos`)
          .set(bearer(userA))
          .send({ title: "Task", dueDate });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: "Due date must be a valid date in YYYY-MM-DD format." });
      }
      expect(await db.todo.count()).toBe(0);
    });
  });

  describe("US-5.3 — Edit or clear a due date", () => {
    it("User sets a due date when editing a todo", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk");
      expect(todo.dueDate).toBeNull();

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ dueDate: "2026-07-20" });

      expect(res.status).toBe(200);
      expect(res.body.dueDate).toBe("2026-07-20");
      expect(res.body.title).toBe("Buy milk");
    });

    it("User clears a due date when editing a todo", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk", { dueDate: "2026-07-20" });

      const omitted = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ title: "Buy oat milk" });
      expect(omitted.body.dueDate).toBe("2026-07-20"); // FR-006 — omitting keeps the date

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ dueDate: null });

      expect(res.status).toBe(200);
      expect(res.body.dueDate).toBeNull();
      expect((await db.todo.findByPk(todo.id)).dueDate).toBeNull();
    });

    it("API rejects an invalid due date on update", async () => {
      const list = await createList(userA, "Groceries");
      const todo = await createTodo(userA, list.id, "Buy milk", { dueDate: "2026-07-20" });

      const res = await request(app)
        .put(`/todo/todos/${todo.id}`)
        .set(bearer(userA))
        .send({ title: "Changed", dueDate: "2026-99-99" });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("Due date must be a valid date in YYYY-MM-DD format.");
      const stored = await db.todo.findByPk(todo.id);
      expect(stored.dueDate).toBe("2026-07-20");
      expect(stored.title).toBe("Buy milk");
    });

    it("User cannot set due date on another user's todo", async () => {
      const list = await createList(userB, "B's list");
      const todo = await createTodo(userB, list.id, "B's task");

      const res = await request(app).put(`/todo/todos/${todo.id}`).set(bearer(userA)).send({ dueDate: "2026-07-15" });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ message: `Todo with id=${todo.id} not found.` });
      expect((await db.todo.findByPk(todo.id)).dueDate).toBeNull();
    });
  });

  describe("FR-007 — sort order unchanged", () => {
    it("still sorts incomplete first, then createdAt, regardless of due dates", async () => {
      const list = await createList(userA, "Work");
      await createTodo(userA, list.id, "Late due", { dueDate: "2030-01-01" });
      await createTodo(userA, list.id, "Early due", { dueDate: "2020-01-01" });

      const res = await request(app).get(`/todo/lists/${list.id}/todos`).set(bearer(userA));

      expect(res.body.map((t) => t.title)).toEqual(["Late due", "Early due"]);
    });
  });
});
