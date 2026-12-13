import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { fixture, example, instant } from "./fixture.ts";

async function setup(t: TestContext) {
  const f = await fixture(t);
  const admin = await f.user("admin@example.test", true);
  const guest = await f.user();
  const start = "2031-05-01T13:00:00.000Z";
  const event = (
    await f.api("POST", "/events", { ...example, startsAt: start }, admin)
  ).data;
  const route = "/events/" + event.id;
  const book = (tickets: unknown) =>
    f.api("POST", route + "/book", { tickets }, guest);
  const cancel = (id: number, token = guest) =>
    f.api("POST", "/bookings/" + id + "/cancel", {}, token);
  const seats = async () =>
    (await f.api("GET", "/events", undefined, guest)).data[0].seatsAvailable;
  return { ...f, admin, guest, event, book, cancel, seats, route, start };
}

test("booking snapshots price, quantity, owner, event and time; history survives price changes and event removal", async (t) => {
  const { book, seats, api, guest, admin, route, event, cancel } =
    await setup(t);
  const result = await book(3);
  assert.equal(result.status, 201);
  const b = result.data;
  assert.deepEqual(
    [b.tickets, b.totalPrice, b.status, b.bookedAt, b.event.id, b.userId],
    [3, 59.85, "confirmed", instant, event.id, 2],
  );
  assert.equal(await seats(), 1);
  await api(
    "PUT",
    route,
    { ...example, ticketPrice: 99, seatsAvailable: undefined },
    admin,
  );
  assert.equal(await seats(), 1);
  await api("DELETE", route, undefined, admin);
  assert.equal(
    (await api("GET", "/bookings/me", undefined, guest)).data[0].totalPrice,
    59.85,
  );
  assert.equal((await book(1)).status, 404);
  assert.equal((await cancel(b.id)).status, 200);
});

test("bad quantities, overselling and unknown events do not create bookings or consume seats", async (t) => {
  const { book, seats, api, guest } = await setup(t);
  for (const n of [0, -1, 0.5, "2", null, true, undefined, 5]) {
    const res = await book(n);
    assert.equal(res.status, n === 5 ? 409 : 400);
    assert.match(res.data.error, /ticket|seat/i);
    assert.equal(await seats(), 4);
  }
  assert.deepEqual(
    (await api("GET", "/bookings/me", undefined, guest)).data,
    [],
  );
  assert.equal(
    (await api("POST", "/events/999/book", { tickets: 1 }, guest)).status,
    404,
  );
});

test("overlapping reservations cannot oversell and concurrent cancellation restores inventory exactly once", async (t) => {
  const { book, seats, cancel } = await setup(t);
  const attempts = await Promise.all([book(4), book(4)]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await seats(), 0);
  const booking = attempts.find((r) => r.status === 201)!.data;
  const cancelled = await Promise.all([cancel(booking.id), cancel(booking.id)]);
  assert.deepEqual(cancelled.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    cancelled.find((r) => r.status === 200)!.data.status,
    "cancelled",
  );
  assert.equal(await seats(), 4);
});

test("only the owner can list or cancel their booking, and the start instant closes both actions", async (t) => {
  const { book, cancel, api, admin, guest, advance, start, seats } =
    await setup(t);
  const b = (await book(1)).data;
  assert.equal((await cancel(b.id, admin)).status, 403);
  assert.equal((await cancel(98765)).status, 404);
  assert.deepEqual(
    (await api("GET", "/bookings/me", undefined, admin)).data,
    [],
  );
  assert.equal(await seats(), 3);
  advance(start);
  assert.equal((await book(1)).status, 409);
  assert.equal((await cancel(b.id)).status, 409);
  assert.equal(
    (await api("GET", "/bookings/me", undefined, guest)).data[0].status,
    "confirmed",
  );
});

test("a failed booking insert rolls back its seat deduction", async (t) => {
  const { db, book, seats } = await setup(t);
  const log = t.mock.method(console, "error", () => {});
  db.exec(
    "CREATE TRIGGER reject_booking BEFORE INSERT ON bookings BEGIN SELECT RAISE(ABORT,'simulated write failure'); END",
  );
  assert.equal((await book(2)).status, 500);
  assert.equal(log.mock.callCount(), 1);
  assert.equal(await seats(), 4);
});
