import { bookings } from "./bookings.ts";
import { events } from "./events.ts";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { openDatabase } from "./db.ts";
import { auth } from "./auth.ts";
import { ApiError } from "./errors.ts";

export function createApp(path: string, now = () => new Date()) {
  const db = openDatabase(path);
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  const accounts = auth(db, now);
  app.use("/api/auth", accounts.router);
  app.use("/api", accounts.protect);
  app.use("/api/events", events(db, now));
  app.use("/api", bookings(db, now));
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Endpoint does not exist." }),
  );
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ApiError)
      return void res.status(err.status).json({ error: err.message });
    if (err.type === "entity.parse.failed")
      return void res.status(400).json({ error: "Invalid JSON body." });
    if (err.type === "entity.too.large")
      return void res.status(413).json({ error: "Request is too large." });
    console.error(err);
    res.status(500).json({ error: "Unexpected server error." });
  };
  app.use(errors);
  return { app, db };
}
