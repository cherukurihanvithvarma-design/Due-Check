import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scoreEmail } from '../../extension/score.js';

const keywords = { words: ['assignment', 'deadline'], senders: ['example.com'] };
const score = (email) => scoreEmail({ sender: '', subject: '', snippet: '', ...email }, keywords);

describe('extension email scoring', () => {
  it('flags a pinned sender or a subject word', () => {
    assert.equal(score({ sender: 'HR <hr@EXAMPLE.com>' }).flagged, true);
    assert.deepEqual(score({ subject: 'Your Assignment' }).matchedWords, ['assignment']);
    assert.equal(score({ subject: 'Your Assignment' }).flagged, true);
  });

  it('needs more than one passing mention in the preview', () => {
    assert.equal(score({ snippet: 'no deadline on this offer' }).flagged, false);
    assert.equal(score({ snippet: 'assignment deadline tomorrow' }).flagged, true);
  });

  it('matches whole words only', () => {
    assert.equal(score({ subject: 'reassignments update' }).score, 0);
  });
});
