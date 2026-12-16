import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Assignment } from '../src/models/Assignment.js';
import { sample, useTestApp } from './helpers.js';

const api = useTestApp();
const create = async (overrides) => (await api.post('/api/assignments').send(sample(overrides))).body;

describe('creating assignments', () => {
  it('saves to the database and returns 201', async () => {
    const response = await api.post('/api/assignments').send(sample());

    assert.equal(response.status, 201);
    const stored = await Assignment.findById(response.body._id);
    assert.equal(stored.company, 'Example Labs');
    assert.equal(stored.status, 'todo');
    assert.equal(stored.checklist.length, 2);
  });

  it('reports every missing field', async () => {
    const response = await api.post('/api/assignments').send({});

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(response.body.error.details).sort(), ['company', 'deadline', 'role']);
    assert.equal(await Assignment.countDocuments(), 0);
  });

  it('rejects a bad date and a script link', async () => {
    const response = await api
      .post('/api/assignments')
      .send(sample({ deadline: 'tomorrow-ish', link: 'javascript:alert(1)' }));

    assert.equal(response.status, 400);
    assert.ok(response.body.error.details.deadline);
    assert.ok(response.body.error.details.link);
  });

  it('will not create one as submitted with open items', async () => {
    const response = await api.post('/api/assignments').send(sample({ status: 'submitted' }));

    assert.equal(response.status, 409);
    assert.equal(await Assignment.countDocuments(), 0);
  });

  it('answers 400 for broken JSON', async () => {
    const response = await api.post('/api/assignments').set('Content-Type', 'application/json').send('{oops');

    assert.equal(response.status, 400);
  });
});

describe('reading assignments', () => {
  it('sorts by deadline, then filters and searches', async () => {
    await create({ company: 'Later Co', deadline: '2027-03-01' });
    await create({ company: 'Sooner Co', deadline: '2027-02-01', status: 'in_progress' });

    const all = await api.get('/api/assignments');
    assert.deepEqual(all.body.map((a) => a.company), ['Sooner Co', 'Later Co']);

    const filtered = await api.get('/api/assignments?status=in_progress');
    assert.equal(filtered.body.length, 1);

    const searched = await api.get('/api/assignments?search=later');
    assert.equal(searched.body[0].company, 'Later Co');
  });

  it('treats search text literally', async () => {
    await create();
    const response = await api.get(`/api/assignments?search=${encodeURIComponent('.*(')}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.length, 0);
  });

  it('answers 400 for a bad id or filter and 404 for a missing record', async () => {
    assert.equal((await api.get('/api/assignments/123')).status, 400);
    assert.equal((await api.get('/api/assignments?status=nope')).status, 400);
    assert.equal((await api.get('/api/assignments/0123456789abcdef01234567')).status, 404);
  });
});

describe('updating and deleting', () => {
  it('allows submitted only after every item is done', async () => {
    const { _id, checklist } = await create();
    const url = `/api/assignments/${_id}`;

    assert.equal((await api.patch(url).send({ status: 'submitted' })).status, 409);

    for (const item of checklist) {
      await api.patch(`${url}/checklist/${item._id}`).send({ done: true });
    }
    assert.equal((await api.patch(url).send({ status: 'submitted' })).status, 200);
    assert.equal((await Assignment.findById(_id)).status, 'submitted');

    // Re-opening an item moves it back to in progress.
    const reopened = await api.patch(`${url}/checklist/${checklist[0]._id}`).send({ done: false });
    assert.equal(reopened.body.status, 'in_progress');
  });

  it('moves to in progress when the first item is ticked', async () => {
    const { _id, checklist } = await create();

    const response = await api.patch(`/api/assignments/${_id}/checklist/${checklist[0]._id}`).send({ done: true });

    assert.equal(response.body.status, 'in_progress');
  });

  it('adds one item without undoing ticks made elsewhere', async () => {
    const { _id, checklist } = await create();
    await api.patch(`/api/assignments/${_id}/checklist/${checklist[0]._id}`).send({ done: true });

    const response = await api.post(`/api/assignments/${_id}/checklist`).send({ text: 'Record a demo' });

    assert.equal(response.status, 201);
    assert.deepEqual(response.body.checklist.map((item) => item.done), [true, false, false]);
    assert.equal((await api.post(`/api/assignments/${_id}/checklist`).send({})).status, 400);
  });

  it('rejects an edit made from an out-of-date copy', async () => {
    const loaded = await create();
    await api.patch(`/api/assignments/${loaded._id}/checklist/${loaded.checklist[0]._id}`).send({ done: true });

    const response = await api.patch(`/api/assignments/${loaded._id}`).send(loaded);

    assert.equal(response.status, 409);
  });

  it('returns 404 for a checklist item that does not exist', async () => {
    const { _id } = await create();
    const response = await api.patch(`/api/assignments/${_id}/checklist/${_id}`).send({ done: true });

    assert.equal(response.status, 404);
  });

  it('will not add an open item to a submitted assignment', async () => {
    const { _id } = await create({ checklist: [], status: 'submitted' });

    const response = await api.patch(`/api/assignments/${_id}`).send({ checklist: [{ text: 'New' }] });

    assert.equal(response.status, 409);
    assert.equal((await Assignment.findById(_id)).checklist.length, 0);
  });

  it('validates updates and ignores protected fields', async () => {
    const { _id } = await create();
    const url = `/api/assignments/${_id}`;

    assert.equal((await api.patch(url).send({ company: '   ' })).status, 400);

    const response = await api.patch(url).send({ _id: '0123456789abcdef01234567', notes: 'hello' });
    assert.equal(response.body._id, _id);
    assert.equal(response.body.notes, 'hello');
  });

  it('rejects a non-boolean checklist value', async () => {
    const { _id, checklist } = await create();
    const response = await api.patch(`/api/assignments/${_id}/checklist/${checklist[0]._id}`).send({ done: 'yes' });

    assert.equal(response.status, 400);
  });

  it('deletes once, then answers 404', async () => {
    const { _id } = await create();

    assert.equal((await api.delete(`/api/assignments/${_id}`)).status, 204);
    assert.equal((await api.delete(`/api/assignments/${_id}`)).status, 404);
    assert.equal(await Assignment.countDocuments(), 0);
  });
});
