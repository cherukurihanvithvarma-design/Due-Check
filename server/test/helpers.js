import { after, before, beforeEach } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/config/db.js';

// A separate database, so tests never touch real data.
const TEST_URI = 'mongodb://127.0.0.1:27017/assignment_tracker_test';

export function useTestApp() {
  const api = request(createApp());

  before(async () => {
    await connectDb(TEST_URI);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });
  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
  });
  after(() => mongoose.disconnect());

  return api;
}

export const sample = (overrides = {}) => ({
  company: 'Example Labs',
  role: 'Developer Intern',
  deadline: '2027-01-10T12:00:00.000Z',
  checklist: [{ text: 'Write README' }, { text: 'Push to GitHub' }],
  ...overrides,
});
