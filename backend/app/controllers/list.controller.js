import db from "../models/index.js";
import logger from "../config/logger.js";
import { getAccessibleListOrNull, parseId } from "../authorization/authorization.js";

const List = db.list;
const MAX_NAME = 100;

/** FR-005 — trim and validate; returns { name } or { error }. */
const validateName = (raw) => {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name) return { error: "List name is required." };
  if (name.length > MAX_NAME) return { error: "List name must be 100 characters or fewer." };
  return { name };
};

const notFound = (res, id) => res.status(404).send({ message: `List with id=${id} not found.` });

const exports = {};

exports.findAll = async (req, res) => {
  try {
    const lists = await List.findAll({ where: { userId: req.user.id }, order: [["name", "ASC"], ["id", "ASC"]] });
    return res.send(lists);
  } catch (err) {
    logger.error(`list findAll failed: ${err.message}`);
    return res.status(500).send({ message: "Error retrieving lists." });
  }
};

exports.create = async (req, res) => {
  const { name, error } = validateName(req.body.name);
  if (error) return res.status(400).send({ message: error });

  try {
    // FR-004 — owner always comes from the session, never the body
    const list = await List.create({ name, userId: req.user.id });
    return res.status(201).send(list);
  } catch (err) {
    logger.error(`list create failed: ${err.message}`);
    return res.status(500).send({ message: "Error creating list." });
  }
};

exports.update = async (req, res) => {
  const id = parseId(req.params.listId);
  if (id === null) return res.status(400).send({ message: "List id must be a positive integer." });

  const { name, error } = validateName(req.body.name);
  if (error) return res.status(400).send({ message: error });

  try {
    const list = await getAccessibleListOrNull(req, id);
    if (!list) return notFound(res, id);

    await list.update({ name });
    return res.send(list);
  } catch (err) {
    logger.error(`list update failed: ${err.message}`);
    return res.status(500).send({ message: "Error updating list." });
  }
};

exports.delete = async (req, res) => {
  const id = parseId(req.params.listId);
  if (id === null) return res.status(400).send({ message: "List id must be a positive integer." });

  try {
    const list = await getAccessibleListOrNull(req, id);
    if (!list) return notFound(res, id);

    await list.destroy();
    return res.send({ message: "List deleted." });
  } catch (err) {
    logger.error(`list delete failed: ${err.message}`);
    return res.status(500).send({ message: "Error deleting list." });
  }
};

export default exports;
