import { Mail } from '../models/Mail.js';
import { analyse } from '../services/analyse.js';
import { severity } from '../services/severity.js';
import { HttpError } from '../utils/httpError.js';
import { pick } from '../utils/pick.js';

const FIELDS = ['title', 'from', 'text', 'category', 'deadline', 'link', 'checklist', 'done'];
const RANK = { high: 0, medium: 1, low: 2, missed: 3, done: 4 };

// Express 5 passes errors from async handlers to the error handler by itself.

/** Adds the severity, which depends on the time of reading and so is never stored. */
const view = (mail) => ({ ...mail.toObject(), severity: severity(mail) });

/** Reads a mail and returns a draft. Nothing is saved. */
export async function analyseMail(req, res) {
  const { text, receivedAt } = readInput(req.body);
  const draft = await analyse(text, receivedAt);
  res.json({ ...draft, severity: severity(draft) });
}

export async function listMails(req, res) {
  const mails = (await Mail.find().sort({ deadline: 1 }).limit(300)).map(view);
  // Most serious first; within one level, the nearest deadline first and undated mail last.
  const due = (mail) => (mail.deadline ? mail.deadline.getTime() : Infinity);
  mails.sort((a, b) => RANK[a.severity.level] - RANK[b.severity.level] || due(a) - due(b) || 0);
  res.json(mails);
}

export async function getMail(req, res) {
  res.json(view(await findOr404(req.params.id)));
}

export async function createMail(req, res) {
  const mail = await Mail.create({ ...pick(req.body, FIELDS), confirmed: true });
  res.status(201).json(view(mail));
}

/** A mail sent by the extension's Gmail scan. It is kept only if it looks worth your time. */
export async function ingestMail(req, res) {
  const { text, receivedAt } = readInput(req.body);
  const { gmailId, from } = req.body;
  if (typeof gmailId !== 'string' || !gmailId) throw new HttpError(400, '"gmailId" is required');

  const draft = await analyse(text, receivedAt);
  if (typeof from === 'string' && from.trim()) draft.from = from.trim().slice(0, 200);
  const { level } = severity(draft);
  if (level === 'low' || level === 'missed') return res.json({ saved: false });

  // A repeated gmailId is rejected by the unique index and becomes a 409.
  const mail = await Mail.create({ ...pick(draft, FIELDS), gmailId });
  res.status(201).json({ saved: true, mail: view(mail) });
}

export async function updateMail(req, res) {
  const mail = await findOr404(req.params.id);
  // An edit sends the time of the copy it loaded, so it cannot silently undo newer changes.
  const loadedAt = req.body?.updatedAt;
  if (loadedAt && loadedAt !== mail.updatedAt.toISOString()) {
    throw new HttpError(409, 'This changed somewhere else. Reload the page and try again.');
  }
  mail.set({ ...pick(req.body, FIELDS), confirmed: true });
  await mail.save();
  res.json(view(mail));
}

export async function addChecklistItem(req, res) {
  const mail = await findOr404(req.params.id);
  mail.checklist.push({ text: req.body?.text });
  mail.done = false; // new work means it is no longer finished
  await mail.save();
  res.status(201).json(view(mail));
}

export async function updateChecklistItem(req, res) {
  const mail = await findOr404(req.params.id);
  const item = mail.checklist.id(req.params.itemId);
  if (!item) throw new HttpError(404, 'Checklist item not found');
  if (typeof req.body?.done !== 'boolean') throw new HttpError(400, '"done" must be true or false');

  item.done = req.body.done;
  if (!item.done) mail.done = false;
  await mail.save();
  res.json(view(mail));
}

export async function deleteMail(req, res) {
  const deleted = await Mail.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, 'Mail not found');
  res.status(204).end();
}

/** What the classifier has learned from: your saved mail, by kind and by sender. */
export async function insights(req, res) {
  const count = (field) =>
    Mail.aggregate([
      { $match: { confirmed: true, [field]: { $ne: '' } } },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]);
  const [categories, senders, total] = await Promise.all([
    count('category'),
    count('from'),
    Mail.countDocuments({ confirmed: true }),
  ]);
  res.json({ total, categories, senders });
}

function readInput(body) {
  const { text, receivedAt } = body ?? {};
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, 'Paste the mail text first');

  const received = receivedAt ? new Date(receivedAt) : new Date();
  if (Number.isNaN(received.getTime())) throw new HttpError(400, 'receivedAt is not a valid date');
  return { text, receivedAt: received };
}

async function findOr404(id) {
  const mail = await Mail.findById(id);
  if (!mail) throw new HttpError(404, 'Mail not found');
  return mail;
}
