import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "./app.ts";
import { databasePath } from "./settings.ts";

const { app, db } = createApp(databasePath);
if (existsSync("dist/index.html")) {
  app.use(express.static(resolve("dist")));
  app.get("/{*page}", (_req, res) => res.sendFile(resolve("dist/index.html")));
}
const port = Number(process.env.PORT ?? 3001);
const server = app.listen(port, "127.0.0.1", () =>
  console.log("Admit One is listening on http://127.0.0.1:" + port),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close(() => db.close()));
