import { Watch } from '../models/Watch.js';
import { findNames, findUntil } from '../services/watch.js';
import { HttpError } from '../utils/httpError.js';

export async function listWatches(req, res) {
  res.json(await Watch.find({ until: { $gte: new Date() } }).sort({ until: 1 }));
}

export async function createWatch(req, res) {
  const sentence = typeof req.body?.sentence === 'string' ? req.body.sentence.trim() : '';
  if (!sentence || sentence.length > 300) throw new HttpError(400, 'Write one sentence of up to 300 characters');

  const names = findNames(sentence);
  if (names.length === 0) {
    throw new HttpError(400, 'I could not tell who you are expecting. Try: a mail from Accenture in the next 10 days.');
  }
  const until = findUntil(sentence);
  if (until < new Date()) throw new HttpError(400, 'That date has already passed');

  res.status(201).json(await Watch.create({ sentence, names, until }));
}

export async function deleteWatch(req, res) {
  const deleted = await Watch.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, 'Check not found');
  res.status(204).end();
}
