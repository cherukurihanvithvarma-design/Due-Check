import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { importanceScore, trainImportance } from '../src/services/importance.js';

describe('importance model', () => {
  it('flags important mail that has no deadline, and leaves adverts alone', () => {
    const model = trainImportance();

    assert.ok(importanceScore(model, 'You have been shortlisted for the technical interview round') > 0.3);
    assert.ok(importanceScore(model, 'Big discount sale newsletter, unsubscribe any time') < 0);
  });

  it('moves the boundary towards what you mark', () => {
    const text = 'Hostel warden notice about room allotment for block C';
    const before = importanceScore(trainImportance(), text);
    const after = importanceScore(trainImportance([{ text, from: '', important: true }]), text);

    assert.ok(after > before && after > 0);
  });
});
