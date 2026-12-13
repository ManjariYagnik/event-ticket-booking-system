import { openDatabase } from "./db.ts";
import { databasePath } from "./settings.ts";
const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw Error("Usage: npm run admin -- registered-email@example.com");
const db = openDatabase(databasePath);
try {
  const result = db
    .prepare("UPDATE users SET role='admin' WHERE email=?")
    .run(email);
  if (!result.changes)
    throw Error("Register this account before granting administrator access.");
  console.log(
    "Administrator role granted. Sign in again to refresh the navigation.",
  );
} finally {
  db.close();
}
