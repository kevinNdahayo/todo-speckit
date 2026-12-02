import bcrypt from "bcryptjs";
import { Op } from "sequelize";
import db from "../models/index.js";
import logger from "../config/logger.js";
import { SALT_ROUNDS } from "./auth.controller.js";
import { getAccessibleUserOrNull, parseId } from "../authorization/authorization.js";

const User = db.user;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const trimmed = (value) => (typeof value === "string" ? value.trim() : "");
const notFound = (res, id) => res.status(404).send({ message: `User with id=${id} not found.` });

const exports = {};

exports.findOne = async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).send({ message: "User id must be a positive integer." });

  try {
    const user = await getAccessibleUserOrNull(req, id);
    if (!user) return notFound(res, id);
    return res.send(user);
  } catch (err) {
    logger.error(`user findOne failed: ${err.message}`);
    return res.status(500).send({ message: "Error retrieving profile." });
  }
};

exports.update = async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).send({ message: "User id must be a positive integer." });

  try {
    const user = await getAccessibleUserOrNull(req, id);
    if (!user) return notFound(res, id);

    // FR-005 — password is optional; when present it must be at least 8 characters
    const { password } = req.body;
    if (password !== undefined && password !== null && password !== "") {
      if (typeof password !== "string" || password.length < 8) {
        return res.status(400).send({ message: "Password must be at least 8 characters." });
      }
    }

    // FR-004 / FR-006 — trim; reject empty required fields; normalize username
    const fName = trimmed(req.body.fName);
    const lName = trimmed(req.body.lName);
    const email = trimmed(req.body.email);
    const username = trimmed(req.body.username).toLowerCase();

    if (!fName) return res.status(400).send({ message: "First name is required." });
    if (!lName) return res.status(400).send({ message: "Last name is required." });
    if (!email) return res.status(400).send({ message: "Email is required." });
    if (!EMAIL_REGEX.test(email)) return res.status(400).send({ message: "Enter a valid email address." });
    if (!username) return res.status(400).send({ message: "Username is required." });

    if (await User.findOne({ where: { username, id: { [Op.ne]: id } } })) {
      return res.status(400).send({ message: "Username is already taken." });
    }
    if (await User.findOne({ where: { email, id: { [Op.ne]: id } } })) {
      return res.status(400).send({ message: "Email is already registered." });
    }

    const changes = { fName, lName, email, username };
    if (password) {
      changes.password = await bcrypt.hash(password, SALT_ROUNDS);
    }

    await User.update(changes, { where: { id } });
    const updated = await User.findByPk(id); // defaultScope — no password hash (FR-007)
    return res.send(updated);
  } catch (err) {
    logger.error(`user update failed: ${err.message}`);
    return res.status(500).send({ message: "Error updating profile." });
  }
};

export default exports;
