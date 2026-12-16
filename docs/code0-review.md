# Code0 review and testing

Code0 was asked to trace a Gmail scan, review the flagging rules and review the date reading. It
read the code and did not run it, so each point was checked before anything changed. The date,
session and flagging examples became tests in `server/test/review.test.js`: all 21 failed on the old
code and pass after the fixes, and the full set of 90 server tests passes. The scanning fixes are in
the extension. They were checked by reading the code and for syntax, not yet by a scan in Chrome.

The prompts used:

1. "Trace what happens from clicking Scan Gmail in extension/popup.js until the mail is saved in MongoDB. List each step with its file and function, and where it could fail."
2. "Review server/src/services/severity.js and organisation.js. Give example mails that would be flagged wrongly or missed, one for each problem."
3. "Review findDeadline and findMeeting in server/src/services/emailParser.js. Give example sentences that would produce the wrong date or time."

## Dates

| Issue | Why it mattered | Fix |
|---|---|---|
| "Sept 5", "Dec. 20", "5 PM on 20 December", "48 hrs" and "2 weeks" were not read | A real deadline got no flag or countdown | These forms are read |
| "Reply with your solution by 20 December" was ignored as a reply date | The due date of the work was lost | It counts when the sentence names the work |
| "Due to Christmas", "Posted by HR on ..." and "we will get back to you within 3 days" became deadlines | The list showed dates that do not exist | These sentences are skipped |
| "Interview on 18th, submit by 15th" picked the 18th | The work would be sent three days late | The submission date is preferred |

## Online sessions

| Issue | Why it mattered | Fix |
|---|---|---|
| "6:30 to 8:30" ended in the morning, and overnight slots ended before they began | A session still open showed as over | The end always follows the start |
| "Morning 7:00 to 8:00" was read as evening | The time was 12 hours out | "Morning" is respected |
| An earlier class date or "sent at 8:00" was taken as the session time | The wrong time was shown | The coming date and a time with am or pm are preferred |

## Flagging

| Issue | Why it mattered | Fix |
|---|---|---|
| A sale or webinar could raise "Act now" or show as a session | Noise makes real alerts easy to ignore | Adverts are set aside first |
| "Send the report to Priya" counted as a summons | Ordinary mail was flagged | Only a place such as a venue or hall counts |
| A hall ticket mentioning a verification code was treated as routine | An exam could be missed | Hall tickets, admit cards and offer letters are never treated as routine |
| "Unstoppable Labs" matched the job site Unstop | Its test link could be missed | Job site names match whole words |

## Scanning

| Issue | Why it mattered | Fix |
|---|---|---|
| One unreadable mail stopped every scan | Mail after it was never checked | It is skipped and tried again next scan |
| Being offline showed a raw browser error | The user could not tell what to do | A clear message is shown |
| A line such as "Starts 11:00 AM" could cut off the subject | The mail lost its title | The subject is kept |

## Still open

- A time with no am or pm in a deadline is read as written.
- All times use the computer's time zone.
- A company name in a news headline can still get the company label.
