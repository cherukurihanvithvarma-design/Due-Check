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
- Chrome extension: send selected mail text to the app, reminders as the deadlines of flagged mail near, and Gmail
  scanning (new mail only, one month or between two dates), repeated every minute (needs the setup in [extension/README.md](extension/README.md)).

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
server/test/  API, parser, flagging, reminder, popup and scan-loop tests (the scan loop runs against a pretend Chrome and Gmail)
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

When the server starts, it reads the deadline again for scanned mail you have not edited, so
an improved reader also corrects mail saved earlier.

## Setup
You need Node.js 22.9 or newer and MongoDB running on your computer.

```bash
git clone <repository-url>
cd assignment-tracker
cd server && npm install
cd ../client && npm install
```
Optional: copy `server/.env.example` to `server/.env` to use another MongoDB database. Keep the
ports (4000 for the server, 5173 for the app): the web app, the extension and the server's CORS
setting all expect them, so changing one means editing `client/vite.config.js` and
`extension/api.js` too.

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

The Chrome extension is a separate step: see [extension/README.md](extension/README.md). The code
ships with a placeholder Google client ID, so Gmail scanning does nothing until you create your own;
pasting a mail on the Teach page and everything else works without it.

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
| `POST /api/mails/unread` | Gmail scan: which recent mail is still unread |
| `POST /api/mails/opened` | Gmail scan: which mail was opened since the last check |
| `PUT /api/mails/:id/seen` | Note that a mail was opened in the app |
| `GET`, `POST /api/watches` | List or add a pre-intimation check |
| `DELETE /api/watches/:id` | Stop one |

Errors have one shape: `{ "error": { "message": "...", "details": {} } }`, with status
400 (invalid input), 403 (not addressed to this computer), 404 (not found), 409 (conflict),
413 (too large) or 500.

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
| 5. Review the flagging rules | Gave example mails flagged wrongly or missed | Turned the examples into tests, which failed before the fix | Adverts filtered before urgent and session rules; job boards matched as whole words; hall tickets and admit cards kept |
| 6. Review date and time reading | Gave sentences that give the wrong date or session time | Turned the sentences into tests, which failed before the fix | More date forms read, false deadlines removed, session end times corrected |
| 7. Review the scan timer, opened-mail check and date view | Traced a new mail to its notification and listed failure points and wrong-output cases | Checked each claim in the code; scan changes run with a pretend Chrome and Gmail in `server/test/scan.test.js` | Retries, opened-mail detection, scan starts and the date view fixed |
| 8. Final review of the README and code | Checked each README claim against the code, and looked for secrets and gaps in the setup steps | Checked each finding in the files | Reminders limited to flagged mail, documentation corrected, tests and limitations completed |

The issues, why they mattered and the fixes are in [docs/code0-review.md](docs/code0-review.md).
Code0 traced these by reading the code and did not run it. The tests are in
`server/test/review.test.js`, and the scan loop is exercised by `server/test/scan.test.js`,
`gmail.test.js` and `period.test.js`. Not changed: a time with no am or pm is read as written, all times use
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

**Who it is for**
- The rules and starter examples are built around a final-year student: exams, placements, job applications and college mail in India. Other users would need their own rules and examples.
- Companies are recognised from a short built-in list, college addresses and placement words. Others
  get no priority until you teach or mark their mail.
- Built for one person on one computer: no accounts or hosting. Two mailboxes on one computer share
  the same database.

**Gmail access and publishing**
- Reading mail uses a restricted Google permission (`gmail.readonly`). The app is in Google's testing
  mode. The extension has no fixed ID, so each person who installs it needs their own OAuth client ID
  and must be a test user of it.
- A public release would need Google's verification of the app (the permission is a restricted
  one), a privacy policy, a fixed extension ID or a Chrome Web Store listing, and probably a paid
  security assessment. That is a project of its own, and keeping all data on the user's computer is
  what keeps it smaller.
- In Google's testing mode an app is limited to 100 test users and shows an "unverified app"
  warning, and Google may make sign-ins expire after about a week.
- The extension asks for more than the scan strictly needs: `scripting` and `activeTab` only keep
  line breaks when you send selected text, and it would work without them. The one Google
  permission, `gmail.readonly`, is the narrowest that can read mail bodies, and it covers the whole
  mailbox, not only mail that looks relevant.

**Alerts**
- Notifications appear only on the computer, while Chrome and the server are running. There are no
  phone alerts.
- Automatic checks start after the first manual scan, or as soon as a pre-intimation check is
  running, and then run every minute. A failed one is shown
  as a mark on the icon, with the reason in the popup.
- Mail you open in Gmail is noticed from what Gmail reports as changed, so nothing is listed again.
  The first time, or after a week or so with Chrome off, the unread mail of the last 30 days is
  read once, and that is skipped above 10,000 unread mails.

**Understanding mail**
- Facts are found with fixed rules for English mail, not a language model. The wrong date or link may
  be picked, so check important ones.
- The classifier and importance model are small. They judge words, not meaning, and need your
  corrections to improve.
- Numeric dates need a four-digit year and are read day first (05/12/2026 is 5 December). A date with no time means 11:59 PM, a time
  with no am or pm in a deadline is read as written, and time zones are ignored.
- A company name in a news headline can still get the company label, and the company list matches
  the start of a name on purpose ("springboard" matches Infosys Springboard).
- Words such as "interview" or "mandatory" near the top of a mail can raise it even when it is a
  newsletter ("10 interview questions").
- An advert with a joining link and no sales words can still be shown as a session.
- The pre-intimation check understands names after from, by or of (or in quotes) and common time
  phrases, and shows what it understood.
- A matching name is not proof of the sender: check links in spam before opening them.

**Scanning and the app**
- A scan reads the sender, subject and text, not attachments or pictures. A month or date scan reads up to
  500 mails; a new-mail scan up to 3,000. A mail that cannot be read is retried; see below.
- The list shows up to 2,000 mails (1,000 for a date range), with no paging or text search.
- Running it needs Node, MongoDB and two terminals; there is no installer. The extension expects
  ports 4000 and 5173.
- Mail text (up to 20,000 characters each) is stored in the local database without encryption.
- There is no login: any program on the computer can read the stored mail through port 4000.
  The server only refuses requests addressed to another host name.
- The models learn from the 500 most recently changed mails; older teaching is forgotten.
- A mail is cut at 18,000 characters when scanned, so a deadline at the very end of a long mail can
  be missed, and HTML-only mail is turned into text crudely.
- Links back to Gmail use your first signed-in Google account, so with several accounts they can
  open the wrong inbox.
- A sentence the pre-intimation check cannot read gets the default of 30 days, shown on the page;
  at most five checks run at once.
- A server error on one mail counts as that mail failing, so a partial outage can cause a mail to
  be given up.
- A mail that cannot be read is retried on each check. It is given up for good, without a message,
  after three checks in which other mail got through, and not at all while nothing else arrives
  (so a server that is down never costs a mail).
- More than 3,000 new mails in one gap leaves the oldest unread.
- A mail already opened in Gmail when it is scanned is never alerted. Mail that goes back to unread,
  or is trashed unread, is not noticed.
- A failure while noting opened mail appears only in the browser console.
- A month or date scan replaces the tab you are on, so save any work there first.

**The date view**
- It lists newest first, so an urgent older mail can sit below a newer one.
- A month scanned only in part counts as scanned, and from 1,000 mails the check for unscanned
  months is skipped.
- A mail pasted by hand is dated the day it was pasted.
- The first automatic check after a watch is set looks at the last day only, so older mail needs a
  month scan.

- Automated tests cover the server, the extension's logic and its scan loop (against a pretend
  Chrome and Gmail). The screens were checked by hand, and the scan has not been tried in a real
  Chrome by an independent tester.
