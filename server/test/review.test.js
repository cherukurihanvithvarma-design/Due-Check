// Cases raised by a Code0 review of the scan, the flagging rules and the date reading.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findDeadline, findMeeting } from '../src/services/emailParser.js';
import { isJobBoard } from '../src/services/organisation.js';
import { readHeader } from '../src/services/pastedMail.js';
import { severity } from '../src/services/severity.js';

const received = new Date('2026-12-16T10:00:00');
const stamp = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const deadline = (text) => stamp(findDeadline(text, received));
const slot = (text) => {
  const meeting = findMeeting(`${text} https://zoom.us/j/1`, received);
  return [stamp(meeting.at), stamp(meeting.end)];
};
const level = (mail) => severity({ category: 'Other', confirmed: false, receivedAt: received, ...mail }, received).level;

describe('deadlines', () => {
  const cases = [
    ['short month "Sept"', 'Please submit by Sept 5.', '9/5 23:59'],
    ['dot after the month', 'Deadline: Dec. 20, 2026.', '12/20 23:59'],
    ['reply with the work by a date', 'Please reply to this mail with your solution by 20 December 2026.', '12/20 23:59'],
    ['time written before the date', 'Deadline: 5 PM on 20 December.', '12/20 17:00'],
    ['hrs', 'Complete the test within 48 hrs.', '12/18 10:00'],
    ['weeks', 'Submit within 2 weeks.', '12/30 10:00'],
    ['"due to" is not a deadline', 'Due to Christmas, we reopen on 26 December.', null],
    ['a posting date', 'Posted by HR on 14 December 2026.', null],
    ['the submit date beats the interview date', 'Interview on 18 December. Submit your portfolio by 15 December.', '12/15 23:59'],
    ['"interview is on" a date', 'Your technical interview is on 18 December 2026 at 11:00 AM.', '12/18 11:00'],
    ['a promise to get back', 'We will get back to you within 3 days.', null],
  ];
  for (const [name, text, expected] of cases) it(name, () => assert.equal(deadline(text), expected));
});

describe('session times', () => {
  const cases = [
    ['6:30 and 8:30', 'Session today between 6:30 and 8:30.', ['12/16 18:30', '12/16 20:30']],
    ['a morning slot', 'Morning batch 7:00 to 8:00.', ['12/16 7:00', '12/16 8:00']],
    ['past midnight', 'Timings: 11:00 PM to 12:30 AM.', ['12/16 23:00', '12/17 0:30']],
    ['skips the recording date', 'Recording of the 10 December class is attached. Next session is 18 December at 6 PM.', ['12/18 18:00', null]],
    ['prefers a time with am or pm', 'Reminder sent at 8:00 this morning. The class is at 6 PM.', ['12/16 18:00', null]],
  ];
  for (const [name, text, expected] of cases) it(name, () => assert.deepEqual(slot(text), expected));
});

describe('flagging', () => {
  it('does not raise an urgent alert for an advert', () => {
    assert.equal(level({ title: 'Registration closes tonight: 40% off the masterclass', text: 'Join now.' }), 'low');
  });
  it('does not read "report to" a person as a summons', () => {
    assert.equal(level({ title: 'Weekly update', text: 'Please send the weekly status report to Priya before the meeting.' }), 'low');
  });
  it('keeps a marketing webinar with a link at the bottom', () => {
    const meeting = { link: 'https://zoom.us/j/1', at: '2026-12-16T18:00:00' };
    assert.equal(level({ title: 'Free webinar on growth', text: 'Join: https://zoom.us/j/1', meeting }), 'low');
  });
  it('does not hide a hall ticket because it mentions a code', () => {
    const mail = { title: 'Hall ticket for the online exam', text: 'Use this verification code to sign in: 483920.', deadline: '2026-12-20' };
    assert.notEqual(level(mail), 'low');
  });
  it('matches job boards as whole words', () => {
    assert.equal(isJobBoard({ from: 'Unstoppable Labs' }), false);
    assert.equal(isJobBoard({ from: 'Team Unstop' }), true);
  });
  it('keeps the subject when a line near the top has a time', () => {
    const text = 'Subject: Test slot\nDear student,\nStarts 11:00 AM\nPlease join on time.';
    assert.match(readHeader(text).text, /^Subject: Test slot/);
  });
});

// Cases from the second Code0 check, after the first set of fixes.
describe('second review', () => {
  it('does not read "weekdays" as weeks', () => assert.equal(deadline('Submit within 5 weekdays.'), null));
  it('keeps the deadline next to an "updated on" date', () => {
    assert.equal(deadline('Updated on 10 December: submit by 20 December.'), '12/20 23:59');
  });
  it('keeps "shared by" a date', () => assert.equal(deadline('Documents must be shared by 20 December.'), '12/20 23:59'));
  it('ignores an RSVP date', () => assert.equal(deadline('RSVP deadline: 5 December.'), null));
  it('reads a reply that asks for a resume', () => {
    assert.equal(deadline('Please reply with your resume by 20 December.'), '12/20 23:59');
  });
  it('prefers the interview date to a results date', () => {
    assert.equal(deadline('Interview on 18 December. Results will be announced by 25 December.'), '12/18 23:59');
  });
  it('is not misled by "good morning"', () => {
    assert.deepEqual(slot('Good morning students. Join the class today 6:30 to 8:30.'), ['12/16 18:30', '12/16 20:30']);
  });
  it('keeps a mandatory webinar', () => {
    const meeting = { link: 'https://zoom.us/j/1', at: '2026-12-16T18:00:00' };
    assert.equal(level({ title: 'Mandatory placement webinar', text: 'Join: https://zoom.us/j/1', meeting }), 'high');
  });
  it('protects a hall ticket named only in the body', () => {
    const mail = { title: 'Your exam details', text: 'Download your hall ticket with the verification code 483920.', deadline: '2026-12-20' };
    assert.notEqual(level(mail), 'low');
  });
  it('knows a job site by its mail domain', () => assert.equal(isJobBoard({ address: 'alerts@indeedemail.com' }), true));
});
