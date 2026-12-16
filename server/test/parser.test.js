import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseEmail } from '../src/services/emailParser.js';
import { useTestApp } from './helpers.js';

const api = useTestApp();
const received = new Date(2026, 11, 16, 10, 0);

// Made-up email in the style of a real take-home task.
const EMAIL = `Dear Candidate,
We appreciate your interest in the Software Developer Intern position at Example Labs.

1. Application Development
* Build a REST API.
* Add validation.
2. Submit a README.

Evaluation
* Code quality – 20%

Please submit within 72 hours. Tool: https://example.com/tool.
`;

describe('email parser', () => {
  it('finds the company, role, link and deadline', () => {
    const draft = parseEmail(EMAIL, received);

    assert.equal(draft.company, 'Example Labs');
    assert.equal(draft.role, 'Software Developer Intern');
    assert.equal(draft.link, 'https://example.com/tool');
    assert.equal(draft.deadline, new Date(2026, 11, 19, 10, 0).toISOString());
  });

  it('keeps tasks and drops headings and marking criteria', () => {
    const items = parseEmail(EMAIL, received).checklist.map((item) => item.text);

    assert.deepEqual(items, ['Build a REST API.', 'Add validation.', 'Submit a README.']);
  });

  it('reads plain lines listed under "submit the following:"', () => {
    const text = `Submission Requirements

Please submit the following:

Environment and setup report.

At least 25 meaningful test cases.

You may submit them as a spreadsheet.

Evaluation`;

    assert.deepEqual(parseEmail(text, received).checklist.map((item) => item.text), [
      'Environment and setup report.',
      'At least 25 meaningful test cases.',
    ]);
  });

  it('reads written dates and rolls over to next year', () => {
    const deadline = (text) => parseEmail(text, received).deadline;

    assert.equal(deadline('Submit by 22 December 2026'), new Date(2026, 11, 22, 23, 59).toISOString());
    assert.equal(deadline('Due: Jan 3'), new Date(2027, 0, 3, 23, 59).toISOString());
    assert.equal(deadline('Submit by 31 February'), null);
    assert.equal(deadline('We were founded on 2 May 2020'), null);
  });

  it('is not fooled by a date for replying', () => {
    const deadline = (text) => parseEmail(text, received).deadline;
    const due = new Date(2026, 11, 30, 23, 59).toISOString();

    assert.equal(deadline("Please confirm you're taking part within 2 days. The work is due by 30 December."), due);
    assert.equal(deadline('Please reply by 10 December. '), null);
  });

  it('reads numeric dates only when the order is clear, and a stated time', () => {
    const deadline = (text) => parseEmail(text, received).deadline;

    assert.equal(deadline('Deadline: 12/20/2026 at 5:00 PM'), new Date(2026, 11, 20, 17, 0).toISOString());
    assert.equal(deadline('Deadline: 2026-12-20'), new Date(2026, 11, 20, 23, 59).toISOString());
    assert.equal(deadline('Due 20 December at 5pm'), new Date(2026, 11, 20, 17, 0).toISOString());
    assert.equal(deadline('Deadline: 03/04/2027'), null);
  });

  it('skips marks in points and does not call a team a job', () => {
    assert.deepEqual(parseEmail('* Code quality: 20 points', received).checklist, []);
    assert.equal(parseEmail('Send your work to the Hiring Team at Acme.', received).role, '');
  });

  it('returns empty values for unrelated text', () => {
    const draft = parseEmail('hello there', received);

    assert.deepEqual(draft, { company: '', role: '', deadline: null, link: '', checklist: [] });
  });
});

describe('POST /api/assignments/parse', () => {
  it('returns a draft without saving anything', async () => {
    const response = await api.post('/api/assignments/parse').send({ text: EMAIL });

    assert.equal(response.status, 200);
    assert.equal(response.body.checklist.length, 3);
    assert.equal((await api.get('/api/assignments')).body.length, 0);
  });

  it('answers 400 for empty text or a bad date', async () => {
    assert.equal((await api.post('/api/assignments/parse').send({ text: '  ' })).status, 400);
    assert.equal((await api.post('/api/assignments/parse').send({ text: 'x', receivedAt: 'no' })).status, 400);
  });
});
