# Due Check

A final-year student gets placement drives, shortlists, assessments, fee notices and event mail all
in one inbox, and the ones with deadlines are easy to miss. Paste a mail into Due Check and it picks
out the deadline and link, works out what kind of mail it is and how serious it is, and learns from
the mail you keep.

## Features
- **Teach:** paste a mail (header lines from Gmail are fine) to get its title, sender, deadline,
  link and key lines, all correctable. Say whether mail like it matters to you.
- **Flagged:** important mail is on top with the reason; ordinary mail waits below.
- Mail like something you taught is ranked higher, more so the more often you taught it.
- Text that is not a mail is rejected.
- Meetings get their own flag with the time to join, and links are shown as expired once it passes
  (judged by the time in the mail; the link itself is not opened).
- Each mail links back to Gmail; this app is not a mail reader.
- Checklist per mail, mark as done, mark important or not, delete.
- Chrome extension: send selected mail text to the app, reminders as deadlines near, and Gmail
  scanning (new mail only, one month or between two dates), repeated every five minutes (needs the setup in [extension/README.md](extension/README.md)).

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
server/src/   routes → controller → model, with services (parser, classifier, importance, severity) and middleware
server/test/  API, parser, countdown and popup tests
client/src/   pages, components, api (all requests), hooks, utils
extension/    background worker, Gmail access, popup
```
The app has no login, so the server listens on `127.0.0.1` only and refuses requests addressed to
any other host name.

## How it reads a mail
1. **Facts** come from text rules (`emailParser.js`).
2. **Kind** comes from a naive Bayes classifier written from scratch (`classifier.js`). It starts with
   a few example sentences per kind and counts your kept mail three times as heavily. A close match to
   a mail you already kept wins over the word statistics.
3. **Importance** comes from a linear support vector machine, also written from scratch
   (`importance.js`), so a mail can be flagged without any deadline. It learns from what you teach
   and from "Mark important" / "Not important".
4. **Seriousness** adds up the kind, the deadline, wording such as "mandatory", likeness to taught
   mail and the importance model (`severity.js`). It is recalculated every time you look.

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
Open http://localhost:5173.

## Test
```bash
cd server
npm test
```
The tests use a separate database, `assignment_tracker_test`, and need MongoDB running.

## API
| Method and path | Purpose |
|---|---|
| `POST /api/mails/analyse` | Read a mail; saves nothing |
| `GET`, `POST /api/mails` | Ranked list, keep a mail |
| `GET`, `PATCH`, `DELETE /api/mails/:id` | Read, update, delete |
| `POST /api/mails/:id/checklist` | Add one item |
| `PATCH /api/mails/:id/checklist/:itemId` | Tick or untick an item |
| `POST /api/mails/ingest` | Gmail scan: keep each message once, ranked |
| `GET /api/mails/insights` | What has been learned, by kind and sender |

Errors have one shape: `{ "error": { "message": "...", "details": {} } }`, with status
400 (invalid input), 404 (not found), 409 (conflict) or 500.

## Screenshots
The data shown is made up.

| Ranked list | Reading a pasted mail |
|---|---|
| ![Ranked list](docs/screenshots/home.png) | ![Reading a mail](docs/screenshots/paste.png) |

## AI development experience (Code0)
These reviews were done on the first version of the project, an assignment tracker
(tag `v1-assignments`). The parser and the checklist and stale-edit checks carried over.

| Task | What Code0 did | What was verified | Outcome |
|---|---|---|---|
| 1. Review the email parser | Explained it and gave example emails it would get wrong | Ran each example through the parser; all behaved as Code0 said, for example a "confirm within 2 days" sentence overrode the real due date | Fixed reply dates, numeric dates, stated times and marks in points, with new tests |
| 2. Trace a checklist tick | Listed each step from the React click to MongoDB and back | Compared the server steps with the code. One wording was wrong: `localOnly` checks the requested host name, not who is calling | Used as a map of the request flow; no code change |
| 3. Review the server | Found stale edits undoing ticks, junk accepted as keywords and no limits on mail data | Reproduced all three on a test database before changing anything | Added a single-item endpoint and a stale-edit check, both still used. The keyword feature was later removed |

## Code0 reviews of the current version

| Task | What Code0 did | What was verified | Outcome |
|---|---|---|---|
| 4. Trace a Gmail scan | Listed each step from the popup to MongoDB and where it could fail | Checked the weak points against the code | One bad mail no longer stops a scan; clearer offline message; subject line kept |
| 5. Review the flagging rules | Gave example mails flagged wrongly or missed | Turned the examples into tests, which failed before the fix | Adverts filtered before urgent and session rules; job boards matched as whole words; hall tickets never treated as routine |
| 6. Review date and time reading | Gave sentences that give the wrong date or session time | Turned the sentences into tests, which failed before the fix | More date forms read, false deadlines removed, session end times corrected |

The issues, why they mattered and the fixes are in [docs/code0-review.md](docs/code0-review.md).
Code0 traced these by reading the code and did not run it. The tests are in
`server/test/review.test.js`. Not changed: a time with no am or pm is read as written, all times use
the computer's time zone, and a company name in a news headline can still get the company label.

## Pre-intimation check

On the Flagged page, type a sentence such as "I will get a mail from Accenture in the next 10 days".
Mail naming that company (sender, subject, text or link), from the last 30 days up to the date given,
goes to the top, including no-reply and spam mail that was scanned.

## Your data stays yours

There is no shared or hosted database. Each install creates its own MongoDB database on that
computer, and the server answers only local requests. Everyone starts with the same basic rules and
starter examples from the code. What the app then learns from your mail stays in your database and
changes nothing for anyone else.

## Known limitations

- One database per computer, with no accounts: if two mailboxes are used on one computer, their mail and learning are mixed.
- The pre-intimation check reads sentences with plain rules, not a language model. It understands names after from, by or of (or in quotes) and common time phrases, and shows what it understood.
- A matching name is not proof of the sender: check links in spam before opening them.
- Companies are recognised from a short built-in list, college addresses and placement words in the subject. Others get no priority until you teach or mark their mail.
- Whether a scanned mail has been opened in Gmail is checked only when a scan runs, for the last 30 days.
**Reading mail**
- Facts are found with fixed rules for English mail, so check them before keeping a mail.
- The classifier starts from a few examples and is often unsure until you have kept some mail. It
  judges words, not meaning.
- Numeric dates are read day first (05/12 is 5 December). Time zones are ignored, and a date with no
  time means 11:59 PM.
- With several dates or links in a mail, the wrong one may be picked. The sender is often missing
  when the pasted text has no "From" line.

**Extension and Gmail**
- The importance model is small: it follows your labels closely and needs corrections to improve.
- Gmail scanning needs your own Google OAuth client ID and has not been tested with a real account.
- A scan reads only the sender, subject and text (not attachments), up to 500
  messages per scan.
- Automatic scans start after the first manual one and run only while Chrome is open.
- The extension expects the app on its default ports, 4000 and 5173.

**The app**
- Built for one person on one computer: no login, not hosted.
- The list holds up to 300 mails, with no paging or search.
- The automated tests cover the API, parser, countdown and popup summary, not the screens.
