import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sample, useTestApp } from './helpers.js';

const api = useTestApp();

describe('unexpected input gets a 400, never a server error', () => {
  const cases = {
    'checklist as text': { checklist: 'abc' },
    'checklist as null': { checklist: null },
    'checklist with a null entry': { checklist: [null] },
    'checklist with a number': { checklist: [5] },
    'company as an object': { company: { a: 1 } },
    'deadline as an object': { deadline: { a: 1 } },
    'unknown status': { status: 'done' },
  };

  for (const [name, fields] of Object.entries(cases)) {
    it(name, async () => {
      const created = await api.post('/api/assignments').send(sample(fields));
      assert.equal(created.status, 400, `create: ${JSON.stringify(created.body)}`);

      const { _id } = (await api.post('/api/assignments').send(sample())).body;
      const updated = await api.patch(`/api/assignments/${_id}`).send(fields);
      assert.equal(updated.status, 400, `update: ${JSON.stringify(updated.body)}`);
    });
  }

  it('refuses requests addressed to another host name', async () => {
    assert.equal((await api.get('/api/assignments').set('Host', 'evil.example')).status, 403);
  });

  it('mail routes reject bad shapes', async () => {
    assert.equal((await api.post('/api/flagged').send([1, 2])).status, 400);
    assert.equal((await api.post('/api/scan-logs').send({ checked: 'many' })).status, 400);
    assert.equal((await api.put('/api/keywords').send({ words: [{ a: 1 }, null], senders: [] })).status, 400);
    assert.equal((await api.post('/api/scan-logs').send({ checked: 3, flagged: 4 })).status, 400);
    assert.equal((await api.post('/api/scan-logs').send({ checked: 1.5, flagged: 0 })).status, 400);

    const email = { gmailId: 'x', sender: 'a' };
    for (const bad of [{ score: 1e308 }, { matchedWords: Array(101).fill('w') }, { receivedAt: '1970-01-01' }]) {
      assert.equal((await api.post('/api/flagged').send({ ...email, ...bad })).status, 400);
    }
  });
});
