# Code0 review and testing

Code0 was asked to trace a Gmail scan, review the flagging rules and review the date reading. It
read the code and did not run it, so each point was checked before anything changed. The date,
session and flagging examples became tests in `server/test/review.test.js`: the first 21 failed on the old
code and pass after the fixes. With the second round below, all 109 server tests pass. The scanning fixes are in
the extension. They are tested against a pretend Chrome, Gmail and tracker (`server/test/scan.test.js`,
`gmail.test.js`, `period.test.js`), not yet by a scan in the real Chrome.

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
| A hall ticket mentioning a verification code was treated as routine | An exam could be missed | Hall tickets and admit cards, and offer letters named in the title, are kept |
| "Unstoppable Labs" matched the job site Unstop | Its test link could be missed | Job site names match whole words |

## Scanning

| Issue | Why it mattered | Fix |
|---|---|---|
| One unreadable mail stopped every scan | Mail after it was never checked | It is skipped and tried again next scan |
| Being offline showed a raw browser error | The user could not tell what to do | A clear message is shown |
| A line such as "Starts 11:00 AM" could cut off the subject | The mail lost its title | The subject is kept |

## Second check, after the fixes

Code0 was then asked to check the fixes and list the limitations. It found that some fixes had
caused new problems. These became tests too, and the scan changes were run with a pretend Chrome,
Gmail and server. They have not yet been run in Chrome itself.

| Issue | Why it mattered | Result |
|---|---|---|
| "Within 5 weekdays" was read as 5 weeks | The deadline was far too late | Fixed |
| "Good morning" turned an evening class into a morning one | The class would be missed | Fixed |
| A mandatory webinar was treated as an advert | A required session was hidden | Fixed |
| A hall ticket named only in the body was treated as routine | An exam could be missed | Fixed |
| "Updated on 10 December: submit by 20 December" lost its date | A real deadline was lost | Fixed |
| An RSVP or results date was taken as the deadline | The wrong date was shown | Fixed |
| "Reply with your resume by" a date was ignored | A real deadline was lost | Fixed |
| A mail that always failed held back every later scan | It was retried for ever | Fixed: given up after three scans |
| Automatic scans stopped at 500 new mails | Older mail was never checked | Fixed: up to 3,000 |
| Automatic scan errors were silent | It looked as if scans were working | Fixed: a mark on the icon and a message in the popup |
| The unread check was skipped above 3,000 unread mails | Old flags stayed | Fixed up to 10,000; listed as a limitation |
| Scans may not restart after Chrome does | No new alerts | Fixed: restarted with Chrome |
| Job site mail domains such as indeedemail.com | Treated as a company | Fixed |
| A public launch needs Google review, hosting and accounts | Cannot be offered to everyone yet | Listed as a limitation |

One point was not right: Code0 reported that a real Google client ID is committed. The Git history
holds only the placeholder.

## Third check, on the scan timer and the date view

Code0 traced a new mail through to its notification and reviewed the opened-mail check, the retry
of failed mails, the way scans start and the date view. Its claims were checked against the code.

| Issue | Why it mattered | Result |
|---|---|---|
| Opened mail was asked for with a label filter that might hide the mail just opened | Opened mail might never be noticed | Fixed: all label changes are read and filtered in the extension |
| A mail not yet saved when it was opened stayed "not opened" | It kept a waiting flag for two weeks | Fixed: each scanned mail now says whether Gmail shows it as opened |
| "Mark all as read" sent more ids than the server accepts, every minute | Opened mail was never noticed | Fixed: sent in groups of 5,000 |
| A failure while noting opened mail stopped the whole scan | A good scan counted as failed | Fixed: the scan completes |
| Three bad mails at the front stopped every scan | The rest of the inbox was never read | Fixed: only connection trouble stops a scan; bad mails are skipped and given up after three scans |
| A lone failing mail was retried for ever | Held back every later scan | Fixed |
| A month scan started automatic checks that then alerted on the whole month | A burst of old alerts | Fixed |
| A new watch could wait 30 minutes for its checks | A late first alert | Fixed: checked every five minutes |
| A check with no sign-in showed a raw error | The user could not tell what to do | Fixed: it says to press Scan Gmail once |
| The date view claimed months were unscanned when the list was cut at 1,000 | A wrong message | Fixed: the cut is shown instead |
| A hand-pasted mail made a month look scanned | A wrong message | Fixed |
| A bad date in the address filtered nothing but looked filtered | Confusing page | Fixed: it is ignored |
| The count included mail that was hidden as done | The count did not match the list | Fixed |

### Code0's re-check of those fixes

Code0 confirmed most rows and found that some fixes caused new problems:

| Issue | Why it mattered | Result |
|---|---|---|
| After the retry change, a server or Gmail outage could use up the three tries of every mail | Mail could be lost for good | Fixed: a mail is given up only when other mail got through in the same scan, Gmail outages stop the scan, and a scan with ten failures and no success stops |
| Every sign-in error said "press Scan Gmail once", even at that button | The real reason was hidden | Fixed: the button shows Chrome's own reason |
| A watch with no earlier scan alerted on a whole month of old mail | A burst of old alerts | Fixed: the first automatic check looks at the last day only |
| The notification counted finished mail and the page did not | The two numbers differed | Fixed: both use the same mails |
| A reversed date range was accepted, and "14 months" read "Scan it" | A confusing page | Fixed |

A lone failing mail in an otherwise quiet inbox is now kept and retried until other mail arrives. That
is a deliberate choice, so that a server that is down never costs a mail, and it is listed below.

## Final review of the whole project

Code0 read the README, this record and the code, and checked each claim.

| Issue | Why it mattered | Result |
|---|---|---|
| Reminders were sent for any mail with a deadline within two days, including adverts and mail marked not important | Noise from mail that does not matter | Fixed: only flagged mail reminds; a test covers it |
| The app and the README said less mail text was stored than is | Wrong claim about the user's data | Fixed: both say the text is stored locally, up to 20,000 characters |
| The README said the port could be changed in `.env`, which would break the app and extension | A setup that does not work | Fixed: it says to keep the ports and what to edit otherwise |
| The API table left out several routes and error codes | Incomplete documentation | Fixed |
| The README said the scan changes were run with a pretend Chrome, but that check was not in the repository | A claim that could not be checked | Fixed: it is now in `server/test`, with the test count updated |
| Old screenshots of the first version and an unused test helper were still there | A reader could mistake them for the current app | Removed |
| The extension setup steps were out of order and left out enabling the Gmail API, the folder-path ID and keeping a client ID out of Git | Setup could fail | Fixed |
| Several real limitations were not listed (no login, 500-mail learning window, long mail cut, several Google accounts and others) | An incomplete list of limitations | Added to the README |

Code0 also found that the old `PLAN.md` build brief is still tracked. It is removed from the project
history before the repository is published.

### A second final review

Code0 was run a last time and asked for the permissions, the limitations and every claim in the
documents. It said it had reused its earlier read of most files, so several of its findings were
about problems already fixed (reminders, the stored-text wording, old screenshots, the test helper).
Checked against the current code, what remained was added to the README: the limits of Google's
testing mode, the permissions that are more than the scan needs, the wording that was hard to follow,
and the weak word matching.

## Still open

- A time with no am or pm in a deadline is read as written.
- All times use the computer's time zone.
- A company name in a news headline can still get the company label.
- The date view lists newest first, so an urgent older mail can sit below a newer, less urgent one.
- A month scanned only in part counts as scanned.
- A mail pasted by hand is dated the day it was pasted.
- More than 3,000 new mails in one gap leaves the oldest unread.
- Mail that goes back to unread, or is trashed unread, is not noticed.
- A mail that fails on its own is retried until other mail arrives with it, then given up for good.
