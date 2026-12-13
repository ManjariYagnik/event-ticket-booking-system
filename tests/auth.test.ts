import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.ts";

test("registration issues a bearer session, normalizes email, and never accepts a supplied admin role", async (t) => {
  const { api, db } = await fixture(t);
  const account = {
    email: "  Ada@example.TEST ",
    password: "only-for-this-test",
    role: "admin",
  };
  const reg = await api("POST", "/auth/register", account);
  assert.equal(reg.status, 201);
  assert.deepEqual(reg.data.user, {
    id: 1,
    email: "ada@example.test",
    role: "user",
  });
  assert.ok(reg.data.token);
  assert.equal((await api("POST", "/auth/register", account)).status, 409);
  const login = await api("POST", "/auth/login", account);
  assert.equal(login.status, 200);
  assert.notEqual(login.data.token, reg.data.token);
  assert.equal(
    (await api("GET", "/events", undefined, login.data.token)).status,
    200,
  );
  assert.equal(
    (await api("POST", "/events", {}, login.data.token)).status,
    403,
  );
  assert.ok(
    !Object.values(db.prepare("SELECT * FROM users").get()!).includes(
      account.password,
    ),
  );
});

test("invalid account details, credentials, missing, invalid and expired sessions are rejected", async (t) => {
  const { api, user, advance } = await fixture(t);
  for (const body of [
    {},
    { email: "bad", password: "12345678" },
    { email: "a@b.co", password: "x" },
  ])
    assert.equal((await api("POST", "/auth/register", body)).status, 400);
  const token = await user();
  for (const email of ["guest@example.test", "missing@example.test"])
    assert.equal(
      (
        await api("POST", "/auth/login", {
          email,
          password: "incorrect-secret",
        })
      ).status,
      401,
    );
  for (const invalid of [undefined, "invalid"])
    assert.equal((await api("GET", "/events", undefined, invalid)).status, 401);
  advance("2032-01-01");
  assert.equal((await api("GET", "/events", undefined, token)).status, 401);
});
