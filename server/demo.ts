import { pathToFileURL } from "node:url";
import type { DatabaseSync } from "node:sqlite";
import { openDatabase } from "./db.ts";
import { databasePath } from "./settings.ts";

export function seed(db: DatabaseSync, now = new Date()) {
  const program = [
    ["SS-01", "Side A Sessions", "The Listening Room", "concert", 1800, 38, 3],
    ["FF-02", "Future Forms", "Design Exchange", "conference", 4500, 60, 6],
    ["CC-03", "Centre Court", "Riverside Tennis Club", "sports", 2400, 12, 9],
    ["AT-04", "After the Interval", "Lyric Theatre", "theatre", 3200, 0, 13],
    ["BL-05", "Blue Hour Live", "Garden Amphitheatre", "concert", 1500, 48, 16],
    ["OF-06", "Open Forum", "Civic Hall", "conference", 0, 80, 20],
  ] as const;
  const insert = db.prepare(
    "INSERT INTO events (code,name,venue,category,priceCents,seatsAvailable,startsAt) VALUES (?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING",
  );
  for (const [code, name, venue, category, cents, seats, offset] of program) {
    const start = new Date(now);
    start.setUTCDate(start.getUTCDate() + offset);
    start.setUTCHours(18, 30, 0, 0);
    insert.run(code, name, venue, category, cents, seats, start.toISOString());
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const db = openDatabase(databasePath);
  try {
    seed(db);
    console.log("Demo program ready.");
  } finally {
    db.close();
  }
}
