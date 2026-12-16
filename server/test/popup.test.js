import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeNext } from '../../extension/next.js';

const now = Date.parse('2026-12-16T10:00:00Z');
const assignment = (hours, status = 'todo') => ({
  company: 'Example Labs',
  role: 'Developer Intern',
  deadline: new Date(now + hours * 3_600_000).toISOString(),
  status,
  checklist: [{ done: false }, { done: true }],
});

describe('popup summary', () => {
  it('describes the first unfinished assignment', () => {
    const next = describeNext([assignment(-5, 'submitted'), assignment(5)], now);

    assert.equal(next.countdown, '5h 0m left');
    assert.equal(next.urgency, 'soon');
    assert.equal(next.detail, 'Developer Intern, 1 item still open');
  });

  it('says so when nothing is due', () => {
    assert.equal(describeNext([assignment(5, 'submitted')], now).title, 'Nothing due');
  });
});
