import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { timeLeft } from '../../client/src/utils/date.js';

const now = Date.parse('2026-12-16T10:00:00Z');
const after = (hours) => new Date(now + hours * 3_600_000).toISOString();

describe('countdown text', () => {
  it('shows days, hours or minutes and how urgent it is', () => {
    assert.deepEqual(timeLeft(after(50), now), { label: '2d 2h left', urgency: 'ok' });
    assert.deepEqual(timeLeft(after(5.5), now), { label: '5h 30m left', urgency: 'soon' });
    assert.deepEqual(timeLeft(after(0.25), now), { label: '15m 0s left', urgency: 'soon' });
  });

  it('says how late an overdue one is', () => {
    assert.deepEqual(timeLeft(after(-26), now), { label: 'Overdue by 1d 2h', urgency: 'overdue' });
  });
});
