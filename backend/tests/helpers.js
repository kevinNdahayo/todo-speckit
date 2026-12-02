import request from "supertest";
import app from "../server.js";
import db from "../app/models/index.js";

/** Recreate the schema for an isolated test run (drops stray tables too). */
export const syncTestDatabase = async () => {
  await db.sequelize.getQueryInterface().dropAllTables();
  await db.sequelize.sync({ force: true });
};

export const closeDatabase = async () => {
  await db.sequelize.close();
};

let counter = 0;

/** Valid registration body; every call gets a unique username/email. */
export const userFields = (overrides = {}) => {
  counter += 1;
  return {
    fName: "Jane",
    lName: "Doe",
    email: `user${counter}@example.com`,
    username: `user${counter}`,
    password: "password123",
    ...overrides,
  };
};

/** Register through the API and return the login payload (includes token). */
export const registerUser = async (overrides = {}) => {
  const res = await request(app).post("/todo/register").send(userFields(overrides));
  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
};

export const bearer = (user) => ({ Authorization: `Bearer ${user.token}` });

/** Create a list through the API as `user`. */
export const createList = async (user, name) => {
  const res = await request(app).post("/todo/lists").set(bearer(user)).send({ name });
  if (res.status !== 201) {
    throw new Error(`createList failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
};

/** Create a todo in `listId` through the API as `user`. */
export const createTodo = async (user, listId, title, extra = {}) => {
  const res = await request(app).post(`/todo/lists/${listId}/todos`).set(bearer(user)).send({ title, ...extra });
  if (res.status !== 201) {
    throw new Error(`createTodo failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
};
