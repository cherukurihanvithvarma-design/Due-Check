import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scanRange } from '../../extension/range.js';

const at = (...parts) => Math.floor(new Date(...parts).getTime() / 1000);
const now = new Date(2026, 11, 17, 10);

describe('scan range', () => {
  it('reads this month the first time, then only what is newer', () => {
    assert.deepEqual(scanRange({ type: 'new' }, undefined, now), { after: at(2026, 11, 1) });
    assert.deepEqual(scanRange({ type: 'new' }, at(2026, 11, 16), now), { after: at(2026, 11, 16) - 3600 });
  });

  it('covers a whole month or both dates', () => {
    assert.deepEqual(scanRange({ type: 'month', month: '2026-11' }, 0, now), { after: at(2026, 10, 1), before: at(2026, 11, 1) });
    assert.deepEqual(scanRange({ type: 'dates', from: '2026-12-01', to: '2026-12-02' }, 0, now), { after: at(2026, 11, 1), before: at(2026, 11, 3) });
  });

  it('explains dates that make no sense', () => {
    assert.throws(() => scanRange({ type: 'month', month: '' }, 0, now), /Pick a month/);
    assert.throws(() => scanRange({ type: 'month', month: '2027-02' }, 0, now), /not started/);
    assert.throws(() => scanRange({ type: 'dates', from: '2026-12-05', to: '2026-12-01' }, 0, now), /after the last/);
  });
});
