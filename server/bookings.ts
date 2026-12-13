import { transaction } from "./db.ts";
import { Router } from "express";
import type { DatabaseSync, SQLInputValue, SQLOutputValue } from "node:sqlite";
import { ApiError } from "./errors.ts";
import { count } from "./validation.ts";

const details = `SELECT b.id,b.userId,b.tickets,b.status,b.bookedAt,b.totalCents/100.0 AS totalPrice,
  e.id AS eventId,e.name,e.venue,e.code,e.category,e.startsAt FROM bookings b JOIN events e ON e.id=b.eventId`;

function present(row: Record<string, SQLOutputValue>) {
  const {
    id,
    userId,
    tickets,
    status,
    bookedAt,
    totalPrice,
    eventId,
    name,
    venue,
    code,
    category,
    startsAt,
  } = row;
  return {
    id,
    userId,
    tickets,
    status,
    bookedAt,
    totalPrice,
    event: { id: eventId, name, venue, code, category, startsAt },
  };
}

export function bookings(db: DatabaseSync, now: () => Date) {
  const router = Router();
  function booking(id: SQLInputValue) {
    const row = db.prepare(details + " WHERE b.id=?").get(id);
    if (!row) throw new ApiError(404, "Booking does not exist.");
    return present(row);
  }
  router.post("/events/:id/book", (req, res) => {
    const tickets = count(req.body?.tickets, "Tickets");
    const eventId = String(req.params.id);
    const result = transaction(db, () => {
      const at = now().toISOString();
      const event = db
        .prepare("SELECT * FROM events WHERE id=? AND archived=0")
        .get(eventId);
      if (!event) throw new ApiError(404, "Event does not exist.");
      if (String(event.startsAt) <= at)
        throw new ApiError(409, "This event has already started.");
      if (tickets > Number(event.seatsAvailable))
        throw new ApiError(409, "There are too few seats available.");
      db.prepare(
        "UPDATE events SET seatsAvailable=seatsAvailable-? WHERE id=?",
      ).run(tickets, eventId);
      const saved = db
        .prepare(
          "INSERT INTO bookings(userId,eventId,tickets,totalCents,bookedAt) VALUES (?,?,?,?,?)",
        )
        .run(
          res.locals.user.id,
          eventId,
          tickets,
          tickets * Number(event.priceCents),
          at,
        );
      return booking(saved.lastInsertRowid);
    });
    res.status(201).json(result);
  });
  router.get("/bookings/me", (_req, res) => {
    res.json(
      db
        .prepare(
          details + " WHERE b.userId=? ORDER BY b.bookedAt DESC,b.id DESC",
        )
        .all(res.locals.user.id)
        .map(present),
    );
  });
  router.post("/bookings/:id/cancel", (req, res) => {
    const id = String(req.params.id);
    res.json(
      transaction(db, () => {
        const b = booking(id);
        if (b.userId !== res.locals.user.id)
          throw new ApiError(403, "Only the booking owner can cancel.");
        if (b.status !== "confirmed")
          throw new ApiError(409, "Booking has already been cancelled.");
        if (String(b.event.startsAt) <= now().toISOString())
          throw new ApiError(409, "This event has already started.");
        db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(id);
        db.prepare(
          "UPDATE events SET seatsAvailable=seatsAvailable+? WHERE id=?",
        ).run(b.tickets, b.event.id);
        return booking(id);
      }),
    );
  });
  return router;
}
