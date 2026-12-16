import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findNames, findUntil, matches } from '../src/services/watch.js';

const now = new Date('2026-12-17T10:00:00');
const day = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

describe('pre-intimation check', () => {
  it('reads who is expected', () => {
    assert.deepEqual(findNames('I will be getting a mail from Accenture in the next 10 days, kindly flag it'), ['Accenture']);
    assert.deepEqual(findNames('Expecting a mail from Tata Consultancy Services company next week'), ['Tata Consultancy Services']);
    assert.deepEqual(findNames('a mail from Infosys or Wipro by the end of the month'), ['Infosys', 'Wipro']);
    assert.deepEqual(findNames('flag something soon'), []);
  });

  it('reads until when', () => {
    assert.equal(day(findUntil('in the next 10 days', now)), '2026-12-27');
    assert.equal(day(findUntil('in the following week', now)), '2026-12-31');
    assert.equal(day(findUntil('by the end of the month', now)), '2026-12-31');
    assert.equal(day(findUntil('by the end of next month', now)), '2027-1-31');
    assert.equal(day(findUntil('before 5 January', now)), '2027-1-5');
    assert.equal(day(findUntil('a mail from them', now)), '2027-1-16');
  });

  it('matches a no-reply mail that only names the company inside', () => {
    const watch = { names: ['Accenture'], createdAt: now, until: new Date('2026-12-27') };
    const mail = { from: 'no-reply', address: 'no-reply@sample-mailer.com', title: 'Registration link', link: '', receivedAt: now, text: 'Accenture registration closes soon. https://example.com/reg' };

    assert.equal(matches(watch, mail), true);
    assert.equal(matches(watch, { ...mail, from: 'LinkedIn' }), false);
    assert.equal(matches(watch, { ...mail, receivedAt: new Date('2027-01-05') }), false);
    assert.equal(matches(watch, { ...mail, text: 'Another company entirely' }), false);
  });
});
