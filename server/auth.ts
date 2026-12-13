import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import type { RequestHandler } from "express";
import { ApiError } from "./errors.ts";

const derive = promisify(scrypt);
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const publicFields = "id,email,role";
const dummySalt = randomBytes(16).toString("hex");

export function auth(db: DatabaseSync, now: () => Date) {
  const router = Router();
  function issue(userId: number | bigint) {
    const token = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      digest(token),
      userId,
      now().getTime() + 86400000,
    );
    return {
      token,
      user: db
        .prepare("SELECT " + publicFields + " FROM users WHERE id=?")
        .get(userId),
    };
  }
  function credentials(body: any) {
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = body?.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      throw new ApiError(400, "Enter a valid email address.");
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      throw new ApiError(400, "Use a password between 8 and 128 characters.");
    return { email, password };
  }
  router.post("/register", async (req, res) => {
    const { email, password } = credentials(req.body);
    const salt = randomBytes(16).toString("hex");
    const key = (await derive(password, salt, 64)) as Buffer;
    const saved = db
      .prepare(
        "INSERT INTO users(email,passwordHash) VALUES (?,?) ON CONFLICT(email) DO NOTHING",
      )
      .run(email, salt + ":" + key.toString("hex"));
    if (!saved.changes)
      throw new ApiError(409, "This email is already registered.");
    res.status(201).json(issue(saved.lastInsertRowid));
  });
  router.post("/login", async (req, res) => {
    const { email, password } = credentials(req.body);
    const user = db
      .prepare("SELECT id,passwordHash FROM users WHERE email=?")
      .get(email);
    const [salt, stored] = String(
      user?.passwordHash ?? dummySalt + ":" + "00".repeat(64),
    ).split(":");
    const key = (await derive(password, salt, 64)) as Buffer;
    if (!timingSafeEqual(key, Buffer.from(stored, "hex")) || !user)
      throw new ApiError(401, "Email or password is incorrect.");
    res.json(issue(Number(user.id)));
  });
  const protect: RequestHandler = (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get("Authorization") ?? "")?.[1];
    const user =
      token &&
      db
        .prepare(
          "SELECT id,email,role FROM sessions JOIN users ON userId=id WHERE digest=? AND expiresAt>?",
        )
        .get(digest(token), now().getTime());
    if (!user) throw new ApiError(401, "Please sign in to continue.");
    res.locals.user = user;
    next();
  };
  return { router, protect };
}
export const adminOnly: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role !== "admin")
    throw new ApiError(403, "Administrator access required.");
  next();
};
