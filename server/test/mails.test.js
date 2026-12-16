import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { useTestApp } from './helpers.js';

const soon = () => new Date(Date.now() + 24 * 3_600_000).toISOString();
const sample = (overrides = {}) => ({
  title: 'Take home assignment',
  from: 'Example Labs',
  text: 'Submit your project.',
  category: 'Assignment',
  deadline: soon(),
  checklist: [{ text: 'Write README' }, { text: 'Push to GitHub' }],
  ...overrides,
});

const DRIVE = `Subject: Example Labs campus placement drive
Eligible batch 2027. Package 6 LPA. Apply now at https://example.com/apply
Last date: 30-12-2099`;

describe('mails API', () => {
  const api = useTestApp();
  const create = async (overrides) => (await api.post('/api/mails').send(sample(overrides))).body;

  it('reads a pasted mail without saving it', async () => {
    const response = await api.post('/api/mails/analyse').send({ text: DRIVE });

    assert.equal(response.body.category, 'Job or internship drive');
    assert.deepEqual(response.body.familiar, { match: 'new' });
    assert.equal(response.body.title, 'Example Labs campus placement drive');
    assert.equal(response.body.link, 'https://example.com/apply');
    assert.ok(response.body.deadline);
    assert.equal((await api.get('/api/mails')).body.length, 0);
    assert.equal((await api.post('/api/mails/analyse').send({ text: '  ' })).status, 400);
  });

  it('learns from a correction you save', async () => {
    const text = 'Subject: Sarthaka update\nSarthaka drive code released for your batch.';
    for (let i = 0; i < 3; i++) await create({ title: 'Sarthaka update', text, category: 'Results', deadline: null });

    const response = await api.post('/api/mails/analyse').send({ text });

    assert.equal(response.body.category, 'Results');
    assert.equal(response.body.familiar.match, 'same');
    assert.equal(response.body.learnedFrom, 3);
  });

  it('learns a kind you name yourself and recognises the next one', async () => {
    const text = 'Hostel mess menu has changed for block C. Vote for next week dishes.';
    await create({ title: 'Mess menu', text, category: 'Hostel', deadline: null });

    const next = await api.post('/api/mails/analyse').send({ text: 'Hostel mess menu has changed for block D. Vote for dishes.' });

    assert.equal(next.body.category, 'Hostel');
    assert.equal(next.body.familiar.match, 'similar');
  });

  it('ranks by seriousness and reports what it learned', async () => {
    await create({ title: 'Fest', category: 'Event', deadline: null });
    await create({ title: 'Due tomorrow' });

    const list = (await api.get('/api/mails')).body;
    const learned = (await api.get('/api/mails/insights')).body;

    assert.deepEqual(list.map((mail) => [mail.title, mail.severity.level]), [['Due tomorrow', 'high'], ['Fest', 'low']]);
    assert.equal(learned.total, 2);
    assert.deepEqual(learned.senders, [{ _id: 'Example Labs', count: 2 }]);
  });

  it('keeps a scanned mail only when it matters, and only once', async () => {
    const important = { gmailId: 'a', from: 'HR', text: 'You are shortlisted for the interview. Deadline: 30-12-2099' };
    const noise = { gmailId: 'b', from: 'Shop', text: 'Discount sale newsletter, unsubscribe any time.' };

    assert.equal((await api.post('/api/mails/ingest').send(important)).status, 201);
    assert.equal((await api.post('/api/mails/ingest').send(important)).status, 409);
    assert.equal((await api.post('/api/mails/ingest').send(noise)).body.saved, false);
    assert.equal((await api.get('/api/mails/insights')).body.total, 0); // not confirmed by you yet
  });

  it('ticks, adds and protects newer changes', async () => {
    const mail = await create();
    await api.patch(`/api/mails/${mail._id}/checklist/${mail.checklist[0]._id}`).send({ done: true });

    const added = await api.post(`/api/mails/${mail._id}/checklist`).send({ text: 'Record a demo' });
    const stale = await api.patch(`/api/mails/${mail._id}`).send(mail);

    assert.deepEqual(added.body.checklist.map((item) => item.done), [true, false, false]);
    assert.equal(stale.status, 409);
    assert.equal((await api.delete(`/api/mails/${mail._id}`)).status, 204);
    assert.equal((await api.get(`/api/mails/${mail._id}`)).status, 404);
  });

  for (const [name, fields] of Object.entries({
    'no title': { title: '' },
    'very long kind': { category: 'x'.repeat(41) },
    'bad date': { deadline: 'tomorrow' },
    'script link': { link: 'javascript:alert(1)' },
    'empty item': { checklist: [null] },
    'object title': { title: { a: 1 } },
  })) {
    it(`rejects ${name} with a 400`, async () => {
      assert.equal((await api.post('/api/mails').send(sample(fields))).status, 400);
    });
  }

  it('refuses requests addressed to another host name', async () => {
    assert.equal((await api.get('/api/mails').set('Host', 'evil.example')).status, 403);
  });
});
