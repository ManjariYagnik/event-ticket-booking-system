import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import express from "express";
import { chromium } from "playwright-core";
import { createApp } from "../server/app.ts";
import { seed } from "../server/demo.ts";

test("browser journeys cover registration, search, booking, cancellation, admin changes and mobile layout", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "admit-one-browser-"));
  const { app, db } = createApp(join(dir, "browser.sqlite"));
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  seed(db);
  app.use(express.static(resolve("dist")));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1380, height: 940 },
    timezoneId: "Asia/Kolkata",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const capture = async (name) => {
    if (process.env.SCREENSHOTS !== "1") return;
    mkdirSync("docs/screenshots", { recursive: true });
    await page.screenshot({
      path: "docs/screenshots/" + name + ".png",
      animations: "disabled",
    });
  };
  await page.goto("http://127.0.0.1:" + server.address().port);
  await button("Sign in").waitFor();
  await capture("sign-in");
  await button("Create an account").click();
  await page.getByLabel("Email address").fill("reader@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("browser-fixture-pass");
  await button("Create account").click();
  await page.getByRole("heading", { name: "Side A Sessions" }).waitFor();
  await capture("program");
  assert.equal(
    await page
      .locator("article")
      .filter({ hasText: "After the Interval" })
      .getByRole("button", { name: "Sold out" })
      .isDisabled(),
    true,
  );
  await page.getByLabel("Search by event name").fill("side");
  await page.waitForFunction(
    () => document.querySelectorAll("article.event-card").length === 1,
  );
  await button("Book tickets").click();
  await page.getByLabel("Number of tickets").fill("2");
  await button("Confirm booking").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await button("My bookings").click();
  await page.getByText("Confirmed", { exact: true }).waitFor();
  await capture("bookings");
  await button("Program").click();
  await page.getByRole("heading", { name: "Side A Sessions" }).waitFor();
  await page.goBack();
  await page.getByText("Confirmed", { exact: true }).waitFor();
  await button("Cancel booking").click();
  await button("Confirm cancellation").click();
  await page.getByText("Cancelled", { exact: true }).waitFor();
  await button("Sign out").click();
  db.prepare("UPDATE users SET role='admin'").run();
  await page.getByLabel("Email address").fill("reader@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("browser-fixture-pass");
  await button("Sign in").click();
  await button("Manage events").click();
  await button("Add event").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Event code").fill("UI-01");
  await dialog.getByLabel("Event name").fill("Browser Premiere");
  await dialog.getByLabel("Venue").fill("City Hall");
  await dialog.getByLabel("Starts at").fill("2099-07-01T18:30");
  await dialog.getByLabel("Ticket price").fill("15");
  await dialog.getByLabel("Available seats").fill("3");
  await button("Save event").click();
  const row = page.getByRole("article").filter({ hasText: "Browser Premiere" });
  await row.getByRole("button", { name: "Edit" }).click();
  await dialog.getByLabel("Event name").fill("Browser Premiere II");
  await button("Save event").click();
  await row.getByRole("button", { name: "Add seats" }).click();
  await dialog.getByLabel("Seats to add").fill("9");
  await dialog.getByRole("button", { name: "Add seats" }).click();
  await row.getByText("12 seats", { exact: true }).waitFor();
  await capture("manage");
  await row.getByRole("button", { name: "Delete" }).click();
  await button("Delete event").click();
  await row.waitFor({ state: "detached" });
  await button("Program").click();
  await page.getByLabel("Search by event name").fill("");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("heading", { name: "Side A Sessions" }).waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await capture("mobile");
  assert.deepEqual(errors, []);
});
