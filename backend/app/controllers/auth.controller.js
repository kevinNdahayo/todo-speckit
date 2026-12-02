import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Op } from "sequelize";
import db from "../models/index.js";
import authConfig from "../config/auth.config.js";
import logger from "../config/logger.js";

const User = db.user;
const Session = db.session;

export const SALT_ROUNDS = 10;
const SESSION_SECONDS = 86400; // FR-005 — 24 hours
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const trimmed = (value) => (typeof value === "string" ? value.trim() : "");

const toPayload = (user, token) => ({
  userId: user.id,
  username: user.username,
  email: user.email,
  fName: user.fName,
  lName: user.lName,
  role: user.role,
  token,
});

/** FR-006 — reuse a non-expired session for the same user, else issue a new one. */
const getOrCreateSession = async (user) => {
  const existing = await Session.findOne({
    where: { userId: user.id, expirationDate: { [Op.gte]: new Date() } },
    order: [["expirationDate", "DESC"]],
  });

  if (existing) {
    return existing;
  }

  const token = jwt.sign({ id: user.id }, authConfig.secret, {
    expiresIn: SESSION_SECONDS,
    jwtid: crypto.randomUUID(), // unique even when two sessions are issued in the same second
  });
  const expirationDate = new Date(Date.now() + SESSION_SECONDS * 1000);

  return Session.create({ token, email: user.email, expirationDate, userId: user.id });
};

const exports = {};

exports.register = async (req, res) => {
  const fName = trimmed(req.body.fName);
  const lName = trimmed(req.body.lName);
  const email = trimmed(req.body.email);
  const username = trimmed(req.body.username).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!fName) return res.status(400).send({ message: "First name is required." });
  if (!lName) return res.status(400).send({ message: "Last name is required." });
  if (!email) return res.status(400).send({ message: "Email is required." });
  if (!EMAIL_REGEX.test(email)) return res.status(400).send({ message: "Enter a valid email address." });
  if (!username) return res.status(400).send({ message: "Username is required." });
  if (!password.trim()) return res.status(400).send({ message: "Password is required." });
  if (password.length < 8) {
    return res.status(400).send({ message: "Password must be at least 8 characters." });
  }

  try {
    if (await User.findOne({ where: { username } })) {
      return res.status(400).send({ message: "Username is already taken." });
    }
    if (await User.findOne({ where: { email } })) {
      return res.status(400).send({ message: "Email is already registered." });
    }

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ fName, lName, email, username, password: hash, role: "worker" });
    const session = await getOrCreateSession(user);

    return res.status(201).send(toPayload(user, session.token));
  } catch (err) {
    logger.error(`register failed: ${err.message}`);
    return res.status(500).send({ message: "Error creating account." });
  }
};

exports.login = async (req, res) => {
  const username = trimmed(req.body.username).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!username) return res.status(400).send({ message: "Username is required." });
  if (!password) return res.status(400).send({ message: "Password is required." });

  try {
    const user = await User.unscoped().findOne({ where: { username } });
    const valid = user ? await bcrypt.compare(password, user.password) : false;

    if (!valid) {
      return res.status(401).send({ message: "Invalid username or password." });
    }

    const session = await getOrCreateSession(user);
    return res.send(toPayload(user, session.token));
  } catch (err) {
    logger.error(`login failed: ${err.message}`);
    return res.status(500).send({ message: "Error signing in." });
  }
};

exports.logout = async (req, res) => {
  try {
    await Session.update(
      { token: "", expirationDate: new Date(0) },
      { where: { token: req.sessionToken, userId: req.user.id } }
    );
    return res.send({ message: "Signed out." });
  } catch (err) {
    logger.error(`logout failed: ${err.message}`);
    return res.status(500).send({ message: "Error signing out." });
  }
};

export default exports;
