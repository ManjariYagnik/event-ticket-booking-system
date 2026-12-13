# Admit One

Admit One is a full-stack event box office. Attendees can browse the program, filter by venue or budget, reserve several seats together and cancel before the show starts. Administrators use the same application to publish events, update their details and manage inventory.

![Desktop program showing event tickets, prices and available seats](docs/screenshots/program.png)

## Run locally

Use Node.js 24 or newer and npm. The server uses Node’s built-in SQLite driver and TypeScript execution. It creates `data/admit-one.sqlite` on first run. Everything required at runtime, including the fonts, is served locally.

If you received the Git bundle, unpack the repository first.

```sh
git clone Manjari-Yagnik.bundle admit-one
cd admit-one
```

From the repository root, install dependencies and start the full application.

```sh
npm ci
npm run demo
npm run build
npm start
```

Open **http://127.0.0.1:3001** and choose **Create an account**. The optional demo command creates six events relative to the day you run it, including a sold-out show and a free event. Running it again preserves existing events with those codes. Registering starts a signed-in attendee session.

### Try the administrator workflow

After registering an email address, grant the role locally. Substitute the registered email for the example.

```sh
npm run admin -- you@example.com
```

Sign out and sign back in, then open **Manage events**. Create a show, add seats, edit its details or delete it. Deleting removes the event from the program while preserving booking history. Deleted event codes remain reserved.

### Develop with hot reload

After `npm ci`, run each command in its own terminal from the repository root.

| Terminal | Command | Address |
| --- | --- | --- |
| API | `npm run server` | http://127.0.0.1:3001/api |
| React + Vite | `npm run dev` | http://127.0.0.1:5173 |

Open the Vite address during development. Vite forwards `/api` requests to port 3001. For a single-server build, Express serves both `dist/` and the API. Set `DATABASE_PATH` to change the SQLite file and `PORT` to change the Express port. Use the same database path for seed, admin and server commands. If you change the API port during development, update the target in `vite.config.js`.

## How a booking works

The API stores prices in integer cents. A booking captures the total at purchase time, so later event price changes leave the receipt intact. The event and booking writes run in one SQLite `BEGIN IMMEDIATE` transaction. The writer lock covers the inventory check, seat decrement and booking insert. A failed insert rolls the whole operation back.

Cancellation checks ownership, confirmation status and the event’s current start time inside another transaction. The successful operation marks the booking cancelled and restores exactly its ticket count. At the start instant, both booking and cancellation close. Dates are stored in UTC and displayed in the browser’s local timezone. This demo uses USD.

Registration creates attendee accounts. Passwords use salted scrypt hashes. Registration and login return opaque bearer tokens with a 24-hour expiry. SQLite stores their SHA-256 digests. The API looks up the current role on each protected request. The SPA stores the token in tab-scoped session storage.

## HTTP API

Send JSON bodies with `Content-Type: application/json`. Authenticated requests use `Authorization: Bearer <token>`. Errors return `{"error":"message"}`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create an account with email and password. Returns user and token, HTTP 201. |
| `POST /api/auth/login` | Public | Sign in with email and password. Returns user and token. |
| `GET /api/events` | Signed in | Upcoming events in start-time order. Admins can use `?scope=all` to include past events. |
| `GET /api/events/search` | Signed in | Combine name, venue, category, dates and price bounds. |
| `POST /api/events` | Admin | Create an event, HTTP 201. |
| `PUT /api/events/:id` | Admin | Update event details. Omit `seatsAvailable` to preserve current inventory. |
| `DELETE /api/events/:id` | Admin | Remove an event from sale, HTTP 204. |
| `POST /api/events/:id/add-seats` | Admin | Increase inventory with `{"seats":50}`. |
| `POST /api/events/:id/book` | Signed in | Reserve with `{"tickets":2}`. Returns the stored booking, HTTP 201. |
| `GET /api/bookings/me` | Signed in | The caller’s confirmed and cancelled bookings, newest first. |
| `POST /api/bookings/:id/cancel` | Owner | Cancel a confirmed booking before the event starts. |

Example event body

```json
{
  "code": "ROOM-01",
  "name": "Listening Room Live",
  "venue": "North Hall",
  "category": "concert",
  "startsAt": "2031-06-02T19:00:00+05:30",
  "ticketPrice": 19.95,
  "seatsAvailable": 80
}
```

Codes are trimmed and case-insensitive. An event price accepts up to two decimal places. Invalid input returns 400. Authentication and permission errors return 401 and 403. Missing resources return 404. Duplicate codes, insufficient seats, started events and repeat cancellations return 409.

Example combined search, after setting `TOKEN` to a token returned by registration or login

```sh
curl -H "Authorization: Bearer $TOKEN" \
  "http://127.0.0.1:3001/api/events/search?name=live&venue=hall&category=concert&from=2031-06-01&to=2031-06-30&minPrice=0&maxPrice=25"
```

Name and venue match case-insensitive substrings. Category is an exact case-insensitive match. Dates are inclusive UTC calendar days. Prices include both bounds.

## Tests and development history

```sh
npm run check
npm test
npm run coverage
npm run build
npm run test:ui
```

The last command uses Playwright Core with an installed Google Chrome. Set `CHROME_CHANNEL=msedge` for an installed Microsoft Edge. To capture the screenshots again, run `SCREENSHOTS=1 npm run test:ui` after building. Tests use disposable database files and leave application data alone.

The repository history pairs failing specifications with implementations for authentication, event administration, booking transactions and browser workflows. For a focused example, compare the booking tests in `be7b2ef` with the transaction implementation in `c18b1fe`. A later browser regression test demonstrates the failure when returning to a booking via the Back button. The following commit fixes it by clearing the previous view’s data on navigation.

[Read the test output and module coverage](docs/test-report.md).

## Screenshots

| Sign in | Booking receipt |
| --- | --- |
| ![Sign-in screen](docs/screenshots/sign-in.png) | ![Confirmed booking with ticket count and total](docs/screenshots/bookings.png) |

| Admin inventory | Mobile program |
| --- | --- |
| ![Admin event list with inventory controls](docs/screenshots/manage.png) | <img src="docs/screenshots/mobile.png" width="260" alt="Program on a phone-sized screen"> |

## My AI Usage

OpenAI Codex was the AI tool used during this assessment. The assessment brief was supplied in one session. Codex chose the stack, wrote the API and browser tests, implemented the backend and frontend, created the ticket artwork in CSS, ran the checks, captured the screenshots and drafted this documentation. Codex also created the Git commits. Each includes its co-author trailer.

AI assistance made it quick to turn the booking rules into executable examples. The most informative checks were the ones that could disprove an assumption. An injected database error checked rollback after the seat decrement. A browser test exposed a navigation bug that the HTTP tests could not detect. Those failures guided the fixes and are visible in the commit history.

The session record comes from the installed Codex app server’s native conversation response. [Open the Codex session export](prompts/codex-thread.json).

