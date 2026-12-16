import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FlaggedEmail } from '../src/models/FlaggedEmail.js';
import { useTestApp } from './helpers.js';

const api = useTestApp();
const email = {
  gmailId: 'abc123',
  sender: 'HR <hr@example.com>',
  subject: 'Your assignment',
  snippet: 'Please submit within 72 hours',
  folder: 'spam',
  matchedWords: ['assignment'],
  score: 2,
};

describe('flagged mail', () => {
  it('saves, lists, rejects duplicates and deletes', async () => {
    const created = await api.post('/api/flagged').send(email);
    assert.equal(created.status, 201);

    assert.equal((await api.post('/api/flagged').send(email)).status, 409);
    assert.equal((await api.get('/api/flagged')).body.length, 1);

    assert.equal((await api.delete(`/api/flagged/${created.body._id}`)).status, 204);
    assert.equal(await FlaggedEmail.countDocuments(), 0);
  });

  it('keeps the date the email arrived, so deadlines count from it', async () => {
    const receivedAt = '2026-12-10T08:00:00.000Z';
    await api.post('/api/flagged').send({ ...email, receivedAt });

    assert.equal((await api.get('/api/flagged')).body[0].receivedAt, receivedAt);
  });

  it('refuses a long body in place of a preview', async () => {
    const response = await api.post('/api/flagged').send({ ...email, snippet: 'x'.repeat(201) });

    assert.equal(response.status, 400);
  });
});

describe('pinned words and scan logs', () => {
  it('returns defaults, then saves a cleaned list', async () => {
    assert.ok((await api.get('/api/keywords')).body.words.includes('assignment'));

    const saved = await api.put('/api/keywords').send({ words: [' Offer ', 'offer', ''], senders: [] });
    assert.deepEqual(saved.body.words, ['offer']);
    assert.deepEqual((await api.get('/api/keywords')).body.words, ['offer']);

    assert.equal((await api.put('/api/keywords').send({ words: 'offer' })).status, 400);
  });

  it('records a scan', async () => {
    assert.equal((await api.post('/api/scan-logs').send({ checked: 10, flagged: 2 })).status, 201);
    assert.equal((await api.get('/api/scan-logs')).body[0].checked, 10);
    assert.equal((await api.post('/api/scan-logs').send({ checked: -1 })).status, 400);
  });
});
