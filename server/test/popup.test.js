import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeNext } from '../../extension/next.js';

const now = Date.parse('2026-12-16T10:00:00Z');
const mail = (hours, done = false) => ({
  title: 'Placement drive',
  from: 'Example Labs',
  deadline: hours === null ? null : new Date(now + hours * 3_600_000).toISOString(),
  done,
});

describe('popup summary', () => {
  it('shows the nearest deadline still ahead', () => {
    const next = describeNext([mail(-5), mail(30, true), mail(null), mail(50), mail(5)], now);

    assert.equal(next.countdown, '5h 0m left');
    assert.equal(next.urgency, 'soon');
    assert.equal(next.title, 'Placement drive');
  });

  it('counts a meeting time as something due', () => {
    const meeting = { ...mail(null), meeting: { at: new Date(now + 3 * 3_600_000).toISOString() } };
    const next = describeNext([mail(30), meeting], now);

    assert.equal(next.countdown, '3h 0m left');
  });

  it('skips mail that is not important', () => {
    const advert = { ...mail(2), severity: { level: 'low' } };
    const flagged = { ...mail(40), severity: { level: 'high' } };

    assert.equal(describeNext([advert, flagged], now).countdown, '1d 16h left');
  });

  it('says so when nothing is due', () => {
    assert.equal(describeNext([mail(5, true)], now).title, 'Nothing due');
  });
});
