import { findDeadline } from '../src/services/emailParser.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findChecklist, findLink, findMeeting, findSender, findTitle, parseEmail } from '../src/services/emailParser.js';

const received = new Date(2026, 11, 16, 10, 0);
const deadline = (text) => parseEmail(text, received).deadline;
const at = (...parts) => new Date(2026, ...parts).toISOString();

describe('mail parser', () => {
  it('reads the date styles college and company mails use', () => {
    assert.equal(deadline('Sample Corp || 2027 Batch || Deadline 17-Dec-2026 04:00 PM'), at(11, 17, 16, 0));
    assert.equal(deadline('Last date: 18/12/2026'), at(11, 18, 23, 59));
    assert.equal(deadline('Registration Deadline Extended to 18th December'), at(11, 18, 23, 59));
    assert.equal(deadline('Due 20 December at 5pm'), at(11, 20, 17, 0));
    assert.equal(deadline('Submit within 72 hours.'), at(11, 19, 10, 0));
  });

  it('ignores reply dates, impossible dates and dates without a cue', () => {
    assert.equal(deadline('Please confirm within 2 days. The work is due by 30 December.'), at(11, 30, 23, 59));
    assert.equal(deadline('Please reply by 10 December. '), null);
    assert.equal(deadline('Submit by 31 February'), null);
    assert.equal(deadline('We were founded on 2 May 2020'), null);
  });

  it('finds a title, a sender and the link to act on', () => {
    assert.equal(findTitle('Dear Students,\n\nPlacement drive on Friday\nDetails below'), 'Placement drive on Friday');
    assert.equal(findSender('From: Career Centre <cgc@example.edu>\nHello'), 'Career Centre');
    assert.equal(findSender('Your application for the Intern role at Example Cloud.'), 'Example Cloud');
    assert.equal(findLink('See https://example.com/about. Apply here: https://example.com/x?id=1.'), 'https://example.com/x?id=1');
  });

  it('uses only the submission section of a long brief', () => {
    const tasks = '- Explore the product\n'.repeat(1) + Array.from({ length: 10 }, (_, i) => `- Task ${i}`).join('\n');
    const text = 'Requirements\n' + tasks + '\nSubmission Requirements\n- A report\n- A demo\nEvaluation\n- Quality';

    assert.deepEqual(findChecklist(text), ['A report', 'A demo']);
  });

  it('skips a tracking link too long to store', () => {
    assert.equal(findLink(`Register: https://example.com/${'x'.repeat(1200)}`), '');
  });

  it('keeps things to send and drops headings and marks', () => {
    const text = '1. Requirements\n- Build an API.\n* Code quality: 20 points\nPlease submit the following:\nA short report.';

    assert.deepEqual(findChecklist(text), ['Build an API.', 'A short report.']);
  });
});

describe('meetings', () => {
  const received = new Date(2026, 11, 17, 9);

  it('reads the link and the time to join', () => {
    const meeting = findMeeting('Interview tomorrow at 5:30 PM. Join: https://meet.google.com/abc-defg-hij.', received);

    assert.equal(meeting.link, 'https://meet.google.com/abc-defg-hij');
    assert.equal(meeting.at, new Date(2026, 11, 18, 17, 30).toISOString());
  });

  it('uses a written date and a time given on another line', () => {
    const meeting = findMeeting('Date: 20 December 2026\nTime: 14:00\nhttps://zoom.us/j/123', received);

    assert.equal(meeting.at, new Date(2026, 11, 20, 14, 0).toISOString());
  });

  it('ignores mail without a meeting link', () => {
    assert.equal(findMeeting('Apply at https://example.com/apply before 5 PM', received), null);
  });
});

describe('dates without a year', () => {
  const received = new Date('2026-12-15T10:00:00');

  it('keeps a recently passed date in the same year', () => {
    assert.equal(new Date(findDeadline('The talk is scheduled on December 3.', received)).getFullYear(), 2026);
  });

  it('moves an early month written in December to the next year', () => {
    assert.equal(new Date(findDeadline('Submit by 3 January.', received)).getFullYear(), 2027);
  });
});

describe('a month followed by a comma', () => {
  it('reads "November, 27, 2026"', () => {
    const date = new Date(findDeadline('Your assessments have been scheduled on Friday, November, 27, 2026.', new Date('2026-11-27T05:00:00')));

    assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate()], [2026, 10, 27]);
  });
});

describe('an event over several days', () => {
  const received = new Date('2026-12-15T10:00:00');

  it('counts until the last day', () => {
    for (const text of ['The conference runs 18–20 December 2026.', 'Join us from 18th to 20th December.']) {
      const date = new Date(findDeadline(text, received));

      assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate()], [2026, 11, 20], text);
    }
  });
});

describe('a daily session invite', () => {
  const invite = (date, timing) =>
    `Training Start Date: ${date}\n*Training Timings : *${timing}\nMeeting Link :\nhttps://teams.microsoft.com/l/meetup-join/sample`;
  const hours = (value) => [new Date(value).getDate(), new Date(value).getHours(), new Date(value).getMinutes()];

  it('reads the slot', () => {
    const meeting = findMeeting(invite('17 December 2026', '6:30 PM to 8:30 PM'), new Date('2026-12-17T11:00:00'));

    assert.deepEqual([hours(meeting.at), hours(meeting.end)], [[17, 18, 30], [17, 20, 30]]);
  });

  it('uses the day it was sent when the mail quotes the first day of the course', () => {
    const meeting = findMeeting(invite('03 December 2026', 'between 6:30 and 8:30'), new Date('2026-12-17T11:00:00'));

    assert.deepEqual(hours(meeting.at), [17, 18, 30]);
  });
});
