# Test report

Run on 13 December 2026 with Node 26.7.0, npm 11.19.0 and Google Chrome 158 on macOS.

| Check | Result |
| --- | --- |
| Express API integration tests | 12 passed |
| Playwright browser journey | 1 passed |
| Strict TypeScript check | Passed |
| Production Vite build | Passed |
| Production startup and restart smoke check | Passed |

The API tests create a separate SQLite file for each scenario. The injected clock makes the event-start boundary reproducible. Coverage below measures the seven API modules loaded by the integration tests. Browser code, command-line entry points, and seed data are outside that measurement.

The production smoke check started the server on loopback, loaded the built SPA, seeded twice, promoted a registered user with the admin CLI, booked two tickets, restarted the server against the same file, and verified the booking and role persisted.

## API tests and coverage

```text
> ticket-desk@1.0.0 coverage
> node --test --experimental-test-coverage --test-coverage-include='server/*.ts' tests/*.test.ts

✔ registration issues a bearer session, normalizes email, and never accepts a supplied admin role (119.585875ms)
✔ invalid account details, credentials, missing, invalid and expired sessions are rejected (83.44575ms)
✔ booking snapshots price, quantity, owner, event and time; history survives price changes and event removal (98.684625ms)
✔ bad quantities, overselling and unknown events do not create bookings or consume seats (65.913875ms)
✔ overlapping reservations cannot oversell and concurrent cancellation restores inventory exactly once (57.706333ms)
✔ only the owner can list or cancel their booking, and the start instant closes both actions (56.698625ms)
✔ a failed booking insert rolls back its seat deduction (51.871ms)
✔ admin creates, edits, adds seats and removes an event, with file-backed persistence (74.276833ms)
✔ event codes are unique on create and update, and malformed fields are rejected (40.82475ms)
✔ upcoming events are chronological; search combines literal text, category, inclusive dates and prices (35.55525ms)
✔ every event mutation enforces the admin role (29.937458ms)
✔ admin inventory includes past events while attendee listings stay upcoming (55.8465ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 442.80475
ℹ start of coverage report
ℹ ---------------------------------------------------------------
ℹ file           | line % | branch % | funcs % | uncovered lines
ℹ ---------------------------------------------------------------
ℹ server         |        |          |         | 
ℹ  app.ts        | 100.00 |    77.78 |   50.00 | 
ℹ  auth.ts       | 100.00 |   100.00 |  100.00 | 
ℹ  bookings.ts   | 100.00 |   100.00 |  100.00 | 
ℹ  db.ts         | 100.00 |   100.00 |  100.00 | 
ℹ  errors.ts     | 100.00 |   100.00 |  100.00 | 
ℹ  events.ts     | 100.00 |    98.15 |  100.00 | 
ℹ  validation.ts | 100.00 |   100.00 |  100.00 | 
ℹ ---------------------------------------------------------------
ℹ all files      | 100.00 |    97.96 |   94.59 | 
ℹ ---------------------------------------------------------------
ℹ end of coverage report
```

## Browser test

The browser used the built React application, a local Express server and an isolated on-disk database. It exercised sign-up, login, sold-out state, name search, booking, browser back navigation, cancellation, admin creation, editing, adding seats, deletion and a 390-pixel viewport.

```text
> ticket-desk@1.0.0 test:ui
> node --test tests/browser.mjs

✔ browser journeys cover registration, search, booking, cancellation, admin changes and mobile layout (2012.431625ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2226.064292
```


## Bundle verification

A clean clone of the submission bundle installed successfully with `npm ci --offline` using the local npm cache. The strict TypeScript check, production build, all 12 API tests and the Chrome journey passed in that clone.
