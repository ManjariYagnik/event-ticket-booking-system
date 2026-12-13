import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import type { TestContext } from "node:test";
import { createApp } from "../server/app.ts";

export const instant = "2031-05-01T12:00:00.000Z";
export const example = {
  code: "SIDE-A",
  name: "Side A Sessions",
  venue: "Studio Hall",
  category: "concert",
  startsAt: "2031-06-02T14:00:00Z",
  ticketPrice: 19.95,
  seatsAvailable: 4,
};

export async function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "ticket-desk-"));
  const path = join(dir, "test.sqlite");
  let now = new Date(instant);
  const { app, db } = createApp(path, () => now);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Expected TCP address");
  const origin = "http://127.0.0.1:" + address.port;
  async function api(
    method: string,
    route: string,
    body?: unknown,
    token?: string,
  ) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(origin + "/api" + route, {
      method,
      headers,
      body: JSON.stringify(body),
    });
    const content = await res.text();
    return { status: res.status, data: content ? JSON.parse(content) : null };
  }
  async function user(email = "guest@example.test", admin = false) {
    const result = await api("POST", "/auth/register", {
      email,
      password: "fixture-pass-123",
    });
    if (admin)
      db.prepare("UPDATE users SET role='admin' WHERE email=?").run(email);
    return result.data.token as string;
  }
  return {
    db,
    path,
    api,
    user,
    advance: (date: string) => {
      now = new Date(date);
    },
  };
}
