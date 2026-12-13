import { resolve } from "node:path";
export const databasePath =
  process.env.DATABASE_PATH || resolve("data/admit-one.sqlite");
