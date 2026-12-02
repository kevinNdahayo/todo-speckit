import db from "../models/index.js";
import logger from "../config/logger.js";
import { getAccessibleListOrNull, getAccessibleTodoOrNull, parseId } from "../authorization/authorization.js";
import { parseDueDate } from "../utils/dueDate.js";

const Todo = db.todo;
const MAX_TITLE = 255;

/** FR-006 — trim and validate; returns { title } or { error }. */
const validateTitle = (raw) => {
  const title = typeof raw === "string" ? raw.trim() : "";
  if (!title) return { error: "Todo title is required." };
  if (title.length > MAX_TITLE) return { error: "Todo title must be 255 characters or fewer." };
  return { title };
};

// FR-009 — incomplete first, then oldest first
const TODO_ORDER = [
  ["completed", "ASC"],
  ["createdAt", "ASC"],
  ["id", "ASC"],
];

const listNotFound = (res, id) => res.status(404).send({ message: `List with id=${id} not found.` });
const todoNotFound = (res, id) => res.status(404).send({ message: `Todo with id=${id} not found.` });

const exports = {};

exports.findAllForList = async (req, res) => {
  const listId = parseId(req.params.listId);
  if (listId === null) return res.status(400).send({ message: "List id must be a positive integer." });

  try {
    const list = await getAccessibleListOrNull(req, listId);
    if (!list) return listNotFound(res, listId);

    const todos = await Todo.findAll({ where: { listId: list.id, userId: req.user.id }, order: TODO_ORDER });
    return res.send(todos);
  } catch (err) {
    logger.error(`todo findAll failed: ${err.message}`);
    return res.status(500).send({ message: "Error retrieving todos." });
  }
};

exports.create = async (req, res) => {
  const listId = parseId(req.params.listId);
  if (listId === null) return res.status(400).send({ message: "List id must be a positive integer." });

  try {
    // FR-004 — parent list must be the caller's before anything else
    const list = await getAccessibleListOrNull(req, listId);
    if (!list) return listNotFound(res, listId);

    const { title, error } = validateTitle(req.body.title);
    if (error) return res.status(400).send({ message: error });

    // Feature 5 — optional calendar due date
    const due = parseDueDate(req.body);
    if (due.error) return res.status(400).send({ message: due.error });

    // FR-005 / FR-007 — ownership from server context; new todos start incomplete
    const todo = await Todo.create({
      title,
      completed: false,
      dueDate: due.provided ? due.value : null,
      listId: list.id,
      userId: req.user.id,
    });
    return res.status(201).send(todo);
  } catch (err) {
    logger.error(`todo create failed: ${err.message}`);
    return res.status(500).send({ message: "Error creating todo." });
  }
};

exports.update = async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).send({ message: "Todo id must be a positive integer." });

  const changes = {};

  if (req.body.title !== undefined) {
    const { title, error } = validateTitle(req.body.title);
    if (error) return res.status(400).send({ message: error });
    changes.title = title;
  }

  if (req.body.completed !== undefined) {
    if (typeof req.body.completed !== "boolean") {
      return res.status(400).send({ message: "Completed must be true or false." });
    }
    changes.completed = req.body.completed;
  }

  // Feature 5 — null clears the due date; omitting it leaves the stored value unchanged
  const due = parseDueDate(req.body);
  if (due.error) return res.status(400).send({ message: due.error });
  if (due.provided) {
    changes.dueDate = due.value;
  }

  try {
    const todo = await getAccessibleTodoOrNull(req, id);
    if (!todo) return todoNotFound(res, id);

    await todo.update(changes);
    return res.send(todo);
  } catch (err) {
    logger.error(`todo update failed: ${err.message}`);
    return res.status(500).send({ message: "Error updating todo." });
  }
};

exports.delete = async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).send({ message: "Todo id must be a positive integer." });

  try {
    const todo = await getAccessibleTodoOrNull(req, id);
    if (!todo) return todoNotFound(res, id);

    await todo.destroy();
    return res.send({ message: "Todo deleted." });
  } catch (err) {
    logger.error(`todo delete failed: ${err.message}`);
    return res.status(500).send({ message: "Error deleting todo." });
  }
};

export default exports;
