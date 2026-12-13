import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { fixture, example } from "./fixture.ts";

test("admin creates, edits, adds seats and removes an event, with file-backed persistence", async (t) => {
  const { user, api, path } = await fixture(t);
  const admin = await user("admin@example.test", true);
  const created = await api("POST", "/events", example, admin);
  assert.equal(created.status, 201);
  const route = "/events/" + created.data.id;
  assert.equal(created.data.ticketPrice, 19.95);
  const reopened = new DatabaseSync(path);
  try {
    assert.equal(
      reopened.prepare("SELECT code FROM events").get()?.code,
      example.code,
    );
  } finally {
    reopened.close();
  }
  assert.equal(
    (await api("PUT", route, { ...example, name: "Encore" }, admin)).data.name,
    "Encore",
  );
  assert.equal(
    (await api("POST", route + "/add-seats", { seats: 3 }, admin)).data
      .seatsAvailable,
    7,
  );
  for (const seats of [0, -2, 0.1, "2", null])
    assert.equal(
      (await api("POST", route + "/add-seats", { seats }, admin)).status,
      400,
    );
  assert.equal((await api("DELETE", route, undefined, admin)).status, 204);
  assert.deepEqual((await api("GET", "/events", undefined, admin)).data, []);
  assert.equal((await api("PUT", route, example, admin)).status, 404);
});

test("event codes are unique on create and update, and malformed fields are rejected", async (t) => {
  const { api, user } = await fixture(t);
  const admin = await user("admin@example.test", true);
  await api("POST", "/events", example, admin);
  const duplicate = await api(
    "POST",
    "/events",
    { ...example, code: " side-a " },
    admin,
  );
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.data.error, /code/i);
  const other = await api("POST", "/events", { ...example, code: "B" }, admin);
  assert.equal(
    (await api("PUT", "/events/" + other.data.id, example, admin)).status,
    409,
  );
  for (const patch of [
    { startsAt: "tomorrow" },
    { startsAt: "2031-02-30T10:00:00Z" },
    { startsAt: "2031-06-01" },
    { ticketPrice: -1 },
    { ticketPrice: 0.001 },
    { seatsAvailable: 0.5 },
    { venue: " " },
    { name: "" },
  ])
    assert.equal(
      (
        await api(
          "POST",
          "/events",
          { ...example, code: "NEW", ...patch },
          admin,
        )
      ).status,
      400,
    );
});

test("upcoming events are chronological; search combines literal text, category, inclusive dates and prices", async (t) => {
  const { api, user } = await fixture(t);
  const token = await user("staff@example.test", true);
  for (const patch of [
    { code: "OLD", startsAt: "2031-04-02T00:00:00Z" },
    {
      code: "LATE",
      name: "Another night",
      category: "theatre",
      ticketPrice: 30,
      startsAt: "2031-07-01T12:00:00Z",
    },
    {},
  ])
    await api("POST", "/events", { ...example, ...patch }, token);
  async function codes(query: string) {
    const result = await api("GET", query, undefined, token);
    assert.equal(result.status, 200);
    return result.data.map((row: any) => row.code);
  }
  assert.deepEqual(await codes("/events"), ["SIDE-A", "LATE"]);
  assert.deepEqual(
    await codes(
      "/events/search?name=side&venue=studio&category=concert&from=2031-06-02&to=2031-06-02&minPrice=19.95&maxPrice=19.95",
    ),
    ["SIDE-A"],
  );
  for (const filter of [
    "venue=missing",
    "name=%25",
    "category=sports",
    "from=2032-01-01",
    "to=2030-01-01",
    "minPrice=40",
    "maxPrice=1",
  ])
    assert.deepEqual(await codes("/events/search?" + filter), []);
  for (const filter of [
    "minPrice=no",
    "from=2031-02-30",
    "minPrice=4&maxPrice=1",
    "from=2032-01-01&to=2031-01-01",
  ])
    assert.equal(
      (await api("GET", "/events/search?" + filter, undefined, token)).status,
      400,
    );
});

test("every event mutation enforces the admin role", async (t) => {
  const { api, user } = await fixture(t);
  const token = await user();
  for (const [method, route] of [
    ["POST", "/events"],
    ["PUT", "/events/1"],
    ["DELETE", "/events/1"],
    ["POST", "/events/1/add-seats"],
  ])
    assert.equal((await api(method, route, {}, token)).status, 403);
});

test("admin inventory includes past events while attendee listings stay upcoming", async (t) => {
  const { api, user } = await fixture(t);
  const staff = await user("staff@example.test", true);
  const guest = await user();
  await api(
    "POST",
    "/events",
    { ...example, startsAt: "2031-04-01T17:00:00Z" },
    staff,
  );
  const inventory = await api("GET", "/events?scope=all", undefined, staff);
  assert.equal(inventory.status, 200);
  assert.equal(inventory.data.length, 1);
  assert.equal(
    (await api("GET", "/events?scope=all", undefined, guest)).status,
    403,
  );
  assert.deepEqual((await api("GET", "/events", undefined, staff)).data, []);
});
