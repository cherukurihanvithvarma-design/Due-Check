# Assignment Tracker

Students applying for jobs receive take-home assignments with short deadlines and long lists of
things to submit, often by email and sometimes in spam. This app turns such an email into a
checklist with a countdown, and will not let you mark the work as submitted while items are open.

## Features
- Paste an assignment email to get a draft: company, role, deadline, link and checklist.
- Dashboard sorted by deadline, with countdown, progress, search and status filter.
- "Submitted" is blocked until every checklist item is done.
- Add, edit and delete assignments, with validation and clear error messages.
- Chrome extension: send selected email text to the tracker.
- Flagged mail page: emails matching your pinned words or senders, including spam
  (needs the Gmail setup in [extension/README.md](extension/README.md)).

## Technologies
MongoDB, Express 5, React 19, Node.js 22, Mongoose, React Router, Vite, plain CSS.
Tests use `node:test` and Supertest. The extension uses Manifest V3 and the Gmail API.

## Architecture
```
Chrome extension ──┐
                   ├──> Express API ──> Mongoose ──> MongoDB
React app ─────────┘
```
```
server/src/   routes → controllers → models, with services (rules, email parser) and middleware
server/test/  API, parser and scoring tests
client/src/   pages, components, api (all requests), hooks, utils
extension/    background worker, Gmail access, scoring, popup
```
The app has no login, so the server listens on `127.0.0.1` only and refuses requests addressed to
any other host name.

## Setup
You need Node.js 22.9 or newer and MongoDB running on your computer.

```bash
git clone <repository-url>
cd assignment-tracker
cd server && npm install
cd ../client && npm install
```
Optional: copy `server/.env.example` to `server/.env` to change the port or database.

## Run
In one terminal:
```bash
cd server
npm start
```
In a second terminal:
```bash
cd client
npm run dev
```
Open http://localhost:5173. To use the extension, follow [extension/README.md](extension/README.md).

## Test
```bash
cd server
npm test
```
The tests use a separate database, `assignment_tracker_test`, and need MongoDB running.

## API
| Method and path | Purpose |
|---|---|
| `GET /api/assignments?status=&search=` | List, sorted by deadline |
| `POST /api/assignments` | Create |
| `GET`, `PATCH`, `DELETE /api/assignments/:id` | Read, update, delete |
| `POST /api/assignments/:id/checklist` | Add one item |
| `PATCH /api/assignments/:id/checklist/:itemId` | Tick or untick an item |
| `POST /api/assignments/parse` | Draft from email text; saves nothing |
| `GET`, `POST /api/flagged`, `DELETE /api/flagged/:id` | Flagged emails |
| `GET`, `POST /api/scan-logs` | Scan history |
| `GET`, `PUT /api/keywords` | Pinned words and senders |

Errors have one shape: `{ "error": { "message": "...", "details": {} } }`, with status
400 (invalid input), 404 (not found), 409 (conflict) or 500.

## Screenshots
| Dashboard | Assignment |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Assignment](docs/screenshots/assignment.png) |

| Paste an email | Flagged mail |
|---|---|
| ![Paste an email](docs/screenshots/new-from-email.png) | ![Flagged mail](docs/screenshots/flagged-mail.png) |

## AI development experience (Code0)
| Task | What Code0 did | What was verified | Outcome |
|---|---|---|---|
| 1. Review the email parser | Explained it and gave example emails it would get wrong | Ran each example through the parser; all behaved as Code0 said, for example a "confirm within 2 days" sentence overrode the real due date | Fixed reply dates, numeric dates, stated times, marks in points and team names, with new tests. Other role wordings are still not read |
| 2. Trace a checklist tick | Listed each step from the React click to MongoDB and back | Compared the server steps with the code. One wording was wrong: `localOnly` checks the requested host name, not who is calling | Used as a map of the request flow; no code change |
| 3. Review the server | Found stale edits undoing ticks, junk accepted as keywords and no limits on mail data | Reproduced all three on the test database before changing anything | Added a single-item endpoint, a stale-edit check and input limits, with tests |

## Known limitations

**Reading emails**
- The parser uses fixed text rules for English emails, so always check the draft before saving.
- Company and role are found only in wording like "for the Developer position at Acme".
- Time zones such as "IST" are ignored; times are read in your computer's time zone. A date with no
  time means 11:59 PM.
- Dates like 03/04/2027 are skipped because the day and month cannot be told apart.
- If an email has several dates or links, the parser may pick the wrong one.

**Extension and Gmail**
- Gmail scanning needs your own Google OAuth client ID and has not been tested with a real account.
- Each scan looks at up to 100 messages from the last 7 days, using only the sender, subject and
  short preview. Words that appear only in the body are missed.
- Automatic scans start after the first manual scan and run only while Chrome is open.
- The extension expects the app on its default ports, 4000 and 5173.

**The app**
- It is built for one person on one computer: there is no login and it is not hosted.
- There is no paging; the flagged mail page shows the newest 200 emails.
- The automated tests cover the API, parser, scoring and countdown, not the screens.
