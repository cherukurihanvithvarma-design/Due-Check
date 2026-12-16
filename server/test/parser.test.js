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
