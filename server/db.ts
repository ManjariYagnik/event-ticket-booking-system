import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function openDatabase(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, passwordHash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin'))
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
      venue TEXT NOT NULL, category TEXT NOT NULL, startsAt TEXT NOT NULL, priceCents INTEGER NOT NULL CHECK(priceCents>=0),
      seatsAvailable INTEGER NOT NULL CHECK(seatsAvailable>=0), archived INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS event_schedule ON events(archived,startsAt);
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id), eventId INTEGER NOT NULL REFERENCES events(id),
      tickets INTEGER NOT NULL CHECK(tickets>=1), totalCents INTEGER NOT NULL CHECK(totalCents>=0), bookedAt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled'))
    );
    CREATE INDEX IF NOT EXISTS booking_owner ON bookings(userId,bookedAt);
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id), expiresAt INTEGER NOT NULL
    );
  `);
  return db;
}

export function transaction<T>(db: DatabaseSync, write: () => T): T {
  // Obtain the SQLite writer lock before reading inventory or booking status.
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = write();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
