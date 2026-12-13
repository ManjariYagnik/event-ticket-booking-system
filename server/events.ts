import { Router } from "express";
import type { RequestHandler } from "express";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { adminOnly } from "./auth.ts";
import { ApiError } from "./errors.ts";
import { cents, count, day, label, timestamp } from "./validation.ts";

const fields =
  "id,code,name,venue,category,startsAt,priceCents / 100.0 AS ticketPrice,seatsAvailable";
export function findEvent(db: DatabaseSync, id: SQLInputValue) {
  const row = db
    .prepare("SELECT " + fields + " FROM events WHERE id=? AND archived=0")
    .get(id);
  if (!row) throw new ApiError(404, "Event does not exist.");
  return row;
}

export function events(db: DatabaseSync, now: () => Date) {
  const router = Router();
  const list: RequestHandler = (req, res) => {
    const where = ["archived=0"];
    const params: SQLInputValue[] = [];
    function filter(sql: string, value: SQLInputValue) {
      where.push(sql);
      params.push(value);
    }
    const query = req.query;
    if (query.scope === "all") {
      if (res.locals.user.role !== "admin")
        throw new ApiError(403, "Administrator access required.");
    } else {
      filter("startsAt>?", now().toISOString());
    }
    for (const field of ["name", "venue", "category"]) {
      if (!query[field]) continue;
      const text = label(query[field], field);
      filter(
        field === "category"
          ? "category=? COLLATE NOCASE"
          : "instr(lower(" + field + "),lower(?))>0",
        text,
      );
    }
    const from = query.from && day(String(query.from));
    const to = query.to && day(String(query.to));
    if (from && to && from > to)
      throw new ApiError(400, "Start date must precede the end date.");
    if (from) filter("startsAt>=?", from + "T00:00:00.000Z");
    if (to) filter("startsAt<=?", to + "T23:59:59.999Z");
    function price(value: unknown) {
      if (value === undefined) return undefined;
      if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value))
        throw new ApiError(400, "Invalid price filter.");
      return cents(Number(value));
    }
    const min = price(query.minPrice),
      max = price(query.maxPrice);
    if (min !== undefined && max !== undefined && min > max)
      throw new ApiError(400, "Minimum price exceeds maximum.");
    if (min !== undefined) filter("priceCents>=?", min);
    if (max !== undefined) filter("priceCents<=?", max);
    res.json(
      db
        .prepare(
          "SELECT " +
            fields +
            " FROM events WHERE " +
            where.join(" AND ") +
            " ORDER BY startsAt,id",
        )
        .all(...params),
    );
  };
  router.get(["/", "/search"], list);
  const save: RequestHandler = (req, res) => {
    const id = req.params.id ? String(req.params.id) : null;
    if (id) findEvent(db, id);
    const b = req.body ?? {};
    const values = [
      label(b.code, "Event code", 40).toUpperCase(),
      label(b.name, "Name"),
      label(b.venue, "Venue"),
      label(b.category, "Category", 60).toLowerCase(),
      timestamp(b.startsAt),
      cents(b.ticketPrice),
    ];
    const seats =
      id && b.seatsAvailable === undefined
        ? null
        : count(b.seatsAvailable, "Seats", 0);
    try {
      if (id) {
        db.prepare(
          "UPDATE events SET code=?,name=?,venue=?,category=?,startsAt=?,priceCents=?,seatsAvailable=coalesce(?,seatsAvailable) WHERE id=?",
        ).run(...values, seats, id);
        res.json(findEvent(db, id));
      } else {
        const saved = db
          .prepare(
            "INSERT INTO events(code,name,venue,category,startsAt,priceCents,seatsAvailable) VALUES (?,?,?,?,?,?,?)",
          )
          .run(...values, seats);
        res.status(201).json(findEvent(db, saved.lastInsertRowid));
      }
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes("UNIQUE constraint failed: events.code")
      )
        throw new ApiError(409, "Event code is already in use.");
      throw err;
    }
  };
  router.post("/", adminOnly, save);
  router.put("/:id", adminOnly, save);
  router.post("/:id/add-seats", adminOnly, (req, res) => {
    const id = String(req.params.id);
    const seats = count(req.body?.seats, "Seats");
    findEvent(db, id);
    db.prepare(
      "UPDATE events SET seatsAvailable=seatsAvailable+? WHERE id=?",
    ).run(seats, id);
    res.json(findEvent(db, id));
  });
  router.delete("/:id", adminOnly, (req, res) => {
    findEvent(db, String(req.params.id));
    db.prepare("UPDATE events SET archived=1 WHERE id=?").run(
      String(req.params.id),
    );
    res.sendStatus(204);
  });
  return router;
}
