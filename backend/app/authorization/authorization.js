import db from "../models/index.js";
import logger from "../config/logger.js";

const Session = db.session;
const User = db.user;

const UNAUTHORIZED = { message: "Unauthorized! Please sign in again." };

/**
 * Feature 1 (FR-004, FR-008) — resolve the Bearer token to exactly one user.
 * Token must exist in the sessions table and not be expired.
 */
export const authenticate = async (req, res, next) => {
  const header = req.get("authorization") || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).send(UNAUTHORIZED);
  }

  try {
    const session = await Session.findOne({ where: { token }, include: [{ model: User }] });

    if (!session || !session.user || new Date(session.expirationDate).getTime() < Date.now()) {
      return res.status(401).send(UNAUTHORIZED);
    }

    req.user = { id: session.user.id, role: session.user.role };
    req.sessionToken = token;
    return next();
  } catch (err) {
    logger.error(`authenticate failed: ${err.message}`);
    return res.status(500).send({ message: "Error validating session." });
  }
};

/** Parse a route id; returns null when it is not a positive integer. */
export const parseId = (value) => {
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 && String(id) === String(value).trim() ? id : null;
};

/** Feature 2 — the list when it exists AND belongs to the caller, otherwise null. */
export const getAccessibleListOrNull = async (req, listId) => {
  const row = await db.list.findOne({ where: { id: listId, userId: req.user.id } });
  return row ?? null;
};

/** Feature 3 — the todo when it exists AND belongs to the caller, otherwise null. */
export const getAccessibleTodoOrNull = async (req, todoId) => {
  const row = await db.todo.findOne({ where: { id: todoId, userId: req.user.id } });
  return row ?? null;
};

/** Feature 4 — the user row only when it is the caller's own profile, otherwise null. */
export const getAccessibleUserOrNull = async (req, userId) => {
  if (userId !== req.user.id) {
    return null;
  }
  const row = await db.user.findByPk(userId);
  return row ?? null;
};
