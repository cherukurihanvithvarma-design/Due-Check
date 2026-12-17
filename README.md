# Due Check

Final-year students get placement drives, shortlists, assessments, fee notices and event mail in one
inbox, and the mails with deadlines are easy to miss. Due Check reads your mail, finds the deadline
and the link, decides how important it is, and tells you before it is too late. It learns from the
mail you tell it matters.

**▶ [Watch the live demo](docs/demo/live-demo.mp4)** (6.5 minutes - kindly view the raw file(by downloading it)): starting the server, the
Chrome extension scanning Gmail, the flagged list with countdowns, and the pre-intimation check. It
was recorded on my own running copy of the app with my real inbox.

## What it does
- **Teach:** paste a mail (the header lines Gmail copies are fine). You get the title, sender,
  deadline, link and key lines, and you can correct any of them. Then say whether mail like this
  matters to you.
- **Flagged:** the mails that need you are on top, each with the reason. Everything else waits below.
- **Smart on its own, and you can teach it:** every scan flags mail by its own rules and models. If
  it ever misses a mail that matters, paste that mail on the Teach page from the sender and switch
  on "matters to me". From then on, mail from that sender and mail like it is flagged in the regular
  scans. The more often you teach it, the higher such mail ranks.
- **Meetings:** a mail with a meeting link gets the time to join, and the link shows as expired once
  the session is over. The app does not open the link; it goes by the time written in the mail.
- **Checklist:** each mail has a to-do list, and you can mark it done, mark it important, or delete it.
- **Pre-intimation check:** tell it "I will get a mail from Accenture in the next 10 days" and it
  watches for that mail and notifies you when it arrives.
- **Chrome extension:** sends selected text to the app, scans Gmail (new mail, one month, or between
  two dates), checks every minute, and shows desktop notifications and reminders. It needs the setup
  in [extension/README.md](extension/README.md).
- Each mail links back to Gmail. The app is not a mail reader.

## Technologies
MongoDB, Express 5, React 19, Node.js 22, Mongoose, React Router, Vite and plain CSS. Tests use
`node:test` and Supertest. The extension uses Manifest V3 and the Gmail API.

## Architecture
```
Chrome extension ──┐
                   ├──> Express API ──> Mongoose ──> MongoDB
React app ─────────┘
```
```
server/src/   routes → controller → model, plus services (parser, classifier, importance, severity)
server/test/  API, parser, flagging, reminder, popup and scan-loop tests
client/src/   pages, components, api (all requests), hooks, utils
extension/    background worker, Gmail access, popup
```
The app has no login, so the server listens on `127.0.0.1` only and refuses requests addressed to
any other host name.

## How it reads a mail
1. **Facts** (title, sender, deadline, link) come from plain text rules in `emailParser.js`.
2. **Kind** (placement, exam, event and so on) comes from a naive Bayes classifier written from
   scratch in `classifier.js`. It starts with a few example sentences per kind and counts the mail
   you kept three times as much. A close match to a kept mail wins over the word counts.
3. **Importance** comes from a small linear support vector machine, also written from scratch in
   `importance.js`. It lets a mail be flagged even with no deadline. It learns from what you teach
   and from "Mark important" and "Not important".
4. **Seriousness** adds up the kind, the deadline, words like "mandatory", the likeness to taught
   mail and the importance score (`severity.js`). It is worked out again every time you look.

**Teaching fixes a miss.** When a scan does not flag a mail you needed, paste it on the Teach page
and mark it as mattering. Its sender and wording are kept, so the next mail like it is picked up by
the kind check, the importance model and the "like what you taught" ranking, without any change to
the code.

When the server starts, it reads the deadline again for scanned mail you have not edited, so an
improved reader also fixes mail saved earlier.

## Setup
You need two things on your computer:
- **Node.js 22.9 or newer** (https://nodejs.org).
- **MongoDB running locally.** Install MongoDB Community Server from https://www.mongodb.com/try/download/community
  and start it, or run it with Docker: `docker run -d -p 127.0.0.1:27017:27017 mongo`.

Then, from any terminal:

```bash
git clone https://github.com/cherukurihanvithvarma-design/Due-Check.git
cd Due-Check
npm run setup
```
`npm run setup` installs what the server and the web app need.

## Run
```bash
npm start
```
This starts the server and the web app together. Press Ctrl+C once to stop both. When both say they
are ready, open http://localhost:5173 in your browser.

If you prefer two terminals, run `npm start` inside `server` and `npm run dev` inside `client`.

Keep the ports as they are (4000 for the server, 5173 for the app): the web app, the extension and
the server's CORS setting all expect them. To use a different MongoDB database, copy
`server/.env.example` to `server/.env` and change only `MONGO_URI`.

The Chrome extension is a separate step, described in [extension/README.md](extension/README.md).
The code ships with a placeholder Google client ID, so Gmail scanning does nothing until you create
your own. Pasting a mail on the Teach page and everything else works without it.

## Demo with made-up mail
Want to look around without installing anything? There is a read-only copy of the app with invented
mail at https://cherukurihanvithvarma-design.github.io/Due-Check/

It shows what the real server answered for that made-up mail, saved in a file. You can tick, mark
done and star, and it all resets when you reload. Pasting your own mail and scanning Gmail need the
real app. Two small things to know: it shows times in your own time zone, and the page loads its font
from Google Fonts.

If you change the app and want to refresh the demo:
1. `npm run demo-data` makes new made-up mail using its own database and rewrites
   `client/src/demo/snapshot.json`. The dates are counted from today, so that file changes every
   time you run it.
2. `npm run publish-demo` builds the demo and puts it on the `gh-pages` branch, which is what GitHub
   Pages shows. It replaces everything on that branch, so only run it when you mean to publish.

## Test
```bash
npm test
```
The tests use their own database, `assignment_tracker_test`, and need MongoDB running.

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
The mail in the extension popup, the mail detail and the demo is made up. The flagged list is from my
own running copy of the app, with company mail and no personal details. The
[live demo video](docs/demo/live-demo.mp4) is different: it shows my real inbox and flagged mail.

**The Chrome extension** sits in the browser toolbar. Its popup shows what is due next (a deadline
or a meeting, for mail that matters) with a countdown, opens the tracker, and starts a Gmail scan:
only new mail, one month, or between two dates. (Without the one-time Google setup, the Scan Gmail
button is greyed out and the popup says so.)

![Extension popup](docs/screenshots/extension-popup-scan.png)

> **Gmail scanning needs a one-time Google setup**, described in [extension/README.md](extension/README.md).
> Until it is done, the Scan Gmail button stays greyed out. Everything else in the popup works.

**The website** lists everything the extension scans and everything you paste, with the mail that
needs you on top and a countdown on each one. This one is from the real app, with the pre-intimation
check open.

![Flagged list](docs/screenshots/flagged-list.png)

**A single mail** (from the demo, so it has the demo banner at the bottom) shows why it was flagged, the deadline or meeting time, a to-do list and the details
you can correct.

![Mail detail](docs/screenshots/mail-detail.png)

**Teaching it a mail** by pasting it:

![Reading a pasted mail](docs/screenshots/paste.png)

## AI development experience (Code0)
I used Code0 to review the code and then checked each of its claims myself before changing anything.
Where it was right I wrote a failing test first, then fixed the code. Where it was wrong or
overstated, I left the code alone.

The first three tasks were on version 1 of the project, an assignment tracker (tag
`v1-assignments`). The parser and the checklist and stale-edit checks carried over.

| Task | What Code0 did | What I checked | Outcome |
|---|---|---|---|
| 1. Review the email parser | Explained it and gave example mails it would get wrong | Ran each example through the parser. All behaved as Code0 said; a "confirm within 2 days" sentence overrode the real due date | Fixed reply dates, numeric dates, stated times and marks in points, with new tests |
| 2. Trace a checklist tick | Listed each step from the React click to MongoDB and back | Compared the steps with the code. One was wrong: `localOnly` checks the requested host name, not who is calling | Used as a map of the request flow; no code change |
| 3. Review the server | Found stale edits undoing ticks, junk accepted as keywords, and no limits on mail data | Reproduced all three on a test database first | Added a single-item endpoint and a stale-edit check. The keyword feature was later removed |

Reviews of the current version:

| Task | What Code0 did | What I checked | Outcome |
|---|---|---|---|
| 4. Trace a Gmail scan | Listed each step from the popup to MongoDB and where it could fail | Checked the weak points in the code | One bad mail no longer stops a scan; clearer offline message; subject line kept |
| 5. Review the flagging rules | Gave example mails flagged wrongly or missed | Turned them into tests that failed before the fix | Adverts filtered first; job boards matched as whole words; hall tickets and admit cards kept |
| 6. Review date and time reading | Gave sentences that produce the wrong date or session time | Turned them into tests that failed before the fix | More date forms read, false deadlines removed, session end times corrected |
| 7. Review the scan timer, opened-mail check and date view | Traced a new mail to its notification and listed failure points | Checked each claim in the code, and ran the scan loop against a pretend Chrome and Gmail (`server/test/scan.test.js`) | Retries, opened-mail detection, scan starts and the date view fixed |
| 8. Final review of the README and code | Checked each README claim against the code and looked for secrets and gaps in setup | Checked each finding in the files | Reminders limited to flagged mail, documents corrected, tests and limitations completed |

The issues, why they mattered and the fixes are in [docs/code0-review.md](docs/code0-review.md).
Code0 read the code and did not run it. The tests for its findings are in
`server/test/review.test.js`, and the scan loop is tested in `scan.test.js`, `gmail.test.js` and
`period.test.js`.

A few things Code0 pointed out are left as they are, on purpose. A time with no am or pm is read as
written, every time uses the computer's time zone, and a company name in a news headline can still
get the company label. They are listed under "Known limitations".

## Pre-intimation check
On the Flagged page, type a sentence such as "I will get a mail from Accenture in the next 10 days".
Any mail naming that company (in the sender, subject, text or link) from the last 30 days up to that
date goes to the top. This includes no-reply and spam mail that was scanned.

## Your data stays yours
There is no shared or hosted database. Each install makes its own MongoDB database on that
computer, and the server answers only local requests. Everyone starts with the same basic rules and
starter examples from the code. What the app learns from your mail stays in your database.

## Known limitations

**Who it is for**
- The rules and starter examples suit a final-year student in India: exams, placements, job
  applications and college mail. Other people would need their own rules and examples.
- Companies are recognised from a short built-in list, college addresses and placement words. Any
  other company gets no priority until you teach or mark its mail.
- It is built for one person on one computer. There are no accounts and no hosting, and two mailboxes
  on one computer share the same database.

**Gmail access and a public launch**
- Reading mail needs Google's `gmail.readonly` permission. It is the narrowest one that can read mail
  bodies, but it covers the whole mailbox, not only mail that looks relevant.
- The app is in Google's testing mode. Each person who installs the extension needs their own OAuth
  client ID and must be a test user of it, because the extension has no fixed ID. Testing mode allows
  100 test users, shows an "unverified app" warning, and may sign you out after about a week.
- A public release would need Google's verification, a privacy policy, a fixed extension ID or a
  Chrome Web Store listing, and probably a paid security check. That is a project of its own. Keeping
  all data on the user's computer keeps it smaller.
- The extension asks for two permissions the scan does not need, `scripting` and `activeTab`. They
  only keep line breaks when you send selected text.

**Alerts**
- Notifications appear only on this computer, while Chrome and the server are running. There are no
  phone alerts.
- Automatic checks start after your first manual scan, or as soon as a pre-intimation check is
  running, and then run every minute. A failed check puts a mark on the extension icon, and the
  popup shows why.
- Mail you open in Gmail is noticed from what Gmail reports as changed, so it is not listed again.
  The first time, or after about a week with Chrome off, the unread mail of the last 30 days is read
  once. That is skipped above 10,000 unread mails.
- Mail that is already opened in Gmail when it is scanned is never alerted. Mail that goes back to
  unread, or is trashed unread, is not noticed.
- A failure while noting opened mail only shows in the browser console.

**Understanding mail**
- Facts are found with fixed rules for English mail, not a language model, so the wrong date or link
  can be picked. Check the important ones.
- The classifier and the importance model are small. They judge words, not meaning, and need your
  corrections to improve. They learn from the 500 most recently changed mails and forget older ones.
- Numeric dates need a four-digit year and are read day first (05/12/2026 is 5 December). A date with
  no time means 11:59 PM. A time with no am or pm is read as written. Time zones are ignored.
- A company name in a news headline can still get the company label. The company list matches the
  start of a name on purpose, so "springboard" matches Infosys Springboard.
- Words like "interview" or "mandatory" near the top of a mail can raise it even when it is a
  newsletter ("10 interview questions").
- An advert with a joining link and no sales words can still be shown as a session.
- The pre-intimation check understands names after from, by or of (or in quotes) and common time
  phrases, and shows what it understood. A sentence it cannot read, such as a range of hours ("in 9-15
  hours"), gets 30 days. At most five
  checks run at once.
- A matching name is not proof of the sender. Check links in spam before opening them.

**Scanning and storage**
- A scan reads the sender, subject and text, not attachments or pictures. A month or date scan reads
  up to 500 mails, and a new-mail scan up to 3,000. More than 3,000 new mails in one gap leaves the
  oldest unread.
- A mail is cut at 18,000 characters, so a deadline at the very end of a long mail can be missed.
  HTML-only mail is turned into text crudely.
- A mail that cannot be read is tried again on every check. It is given up for good, without a
  message, after three checks in which other mail did get through. While nothing else arrives, it is
  never given up, so a server that is down never costs a mail. A server error on one mail counts as
  that mail failing, so a partial outage can still cost a mail.
- Mail text (up to 20,000 characters each) is stored in the local database without encryption.
- There is no login. Any program on the computer can read the stored mail through port 4000. The
  server only refuses requests addressed to another host name.
- Links back to Gmail use your first signed-in Google account, so with several accounts they can
  open the wrong inbox.

**The app and the date view**
- Running it needs Node and MongoDB. There is no installer, and the extension expects ports 4000
  and 5173.
- The database is still called `assignment_tracker`, from version 1. Renaming it would hide the mail
  already saved, so it was left alone.
- On Windows, if `npm start` stops early (for example because MongoDB is not running), check that
  nothing is left on ports 4000 or 5173 before starting again.
- The list shows up to 2,000 mails (1,000 for a date range), with no paging or text search.
- The date view lists newest first, so an urgent older mail can sit below a newer one.
- A month scanned only in part counts as scanned. From 1,000 mails, the check for unscanned months
  is skipped.
- A mail pasted by hand is dated the day it was pasted.
- In the demo, times are shown in the visitor's time zone, so "3:00 PM" can read differently for
  someone outside India.
- The first automatic check after a pre-intimation check is set looks at the last day only, so older
  mail needs a month scan.
- A month or date scan replaces the tab you are on, so save any work there first.

**Testing**
- Automated tests cover the server, the extension's logic and its scan loop (run against a pretend
  Chrome and Gmail). I checked the screens by hand, on the real app and on the demo. The scan has
  not been tried in a real Chrome by an independent tester.
