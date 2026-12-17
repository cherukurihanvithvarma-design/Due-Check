import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dueReminders } from '../../extension/remind.js';

const HOUR = 3_600_000;
const now = Date.parse('2026-12-17T10:00:00Z');
const mail = (_id, hours, count, level = 'medium') => ({
  _id,
  deadline: new Date(now + hours * HOUR).toISOString(),
  related: { count },
  severity: { level },
});

describe('reminders', () => {
  it('reminds only about deadlines within two days', () => {
    const due = dueReminders([mail('a', 10, 0), mail('b', 100, 5), mail('c', -1, 5)], {}, now);

    assert.deepEqual(due.map((item) => item._id), ['a']);
  });

  it('never reminds about adverts or mail marked not important', () => {
    const due = dueReminders([mail('ad', 10, 0, 'low'), mail('late', 10, 0, 'missed'), mail('real', 10, 0, 'high')], {}, now);

    assert.deepEqual(due.map((item) => item._id), ['real']);
  });

  it('reminds more often about mail like what you taught', () => {
    const mails = [mail('new', 10, 0), mail('watched', 10, 3)];
    const due = dueReminders(mails, { new: now - 4 * HOUR, watched: now - 4 * HOUR }, now);

    assert.deepEqual(due.map((item) => item._id), ['watched']);
  });
});
