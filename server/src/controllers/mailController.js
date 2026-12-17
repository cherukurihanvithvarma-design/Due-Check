import { Mail } from '../models/Mail.js';
import { Watch } from '../models/Watch.js';
import { analyse, loadLearned } from '../services/analyse.js';
import { findMeeting } from '../services/emailParser.js';
import { countRelated } from '../services/familiarity.js';
import { findHighlights } from '../services/highlights.js';
import { importanceScore } from '../services/importance.js';
import { isOrganisation } from '../services/organisation.js';
import { looksLikeMail } from '../services/pastedMail.js';
import { severity } from '../services/severity.js';
import { expectedName } from '../services/watch.js';
import { HttpError } from '../utils/httpError.js';
import { pick } from '../utils/pick.js';

const FIELDS = ['title', 'from', 'address', 'text', 'category', 'deadline', 'link', 'checklist', 'done', 'important'];
const RANK = { high: 0, medium: 1, low: 2, missed: 3, done: 4 };

// Express 5 passes errors from async handlers to the error handler by itself.

/** Adds what is worked out on each read: highlights, related mail and seriousness. */
function view(mail, { taught, model }, watches) {
  const related = countRelated(mail, taught);
  const score = importanceScore(model, mail.text, mail.from);
  const meeting = findMeeting(mail.text, mail.receivedAt ?? mail.createdAt);
  const expected = expectedName(watches, mail);
  const arrived = { ...mail.toObject(), meeting, expected, seen: false, done: false };
  const levelWhenArrived = severity(arrived, mail.receivedAt ?? mail.createdAt, { related, score }).level;
  return {
    ...mail.toObject(),
    expected,
    meeting,
    organisation: isOrganisation(mail),
    highlights: findHighlights(mail.text),
    related,
    // Whether it was important when it arrived, however late you look and even if it has passed.
    mattered: ['high', 'medium'].includes(levelWhenArrived),
    severity: severity({ ...mail.toObject(), meeting, expected }, new Date(), { related, score }),
  };
}

const viewOne = async (mail) => view(mail, await loadLearned(), await Watch.find());

/** Reads a pasted mail and returns a draft. Nothing is saved. */
export async function analyseMail(req, res) {
  const { text, receivedAt } = readInput(req.body);
  requireMail(text);
  const draft = await analyse(text, receivedAt);
  res.json({ ...draft, severity: severity(draft, new Date(), draft) });
}

export async function listMails(req, res) {
  const received = dateRange(req.query);
  // Ranked here, after reading, so the limit must be high enough never to hide an open mail.
  const query = received
    ? Mail.find({ receivedAt: received }).sort({ receivedAt: -1 }).limit(1000)
    : Mail.find().sort({ createdAt: -1 }).limit(2000);
  const [found, learned, watches] = await Promise.all([query, loadLearned(), Watch.find()]);
  // The full text stays behind: a list does not show it, and it is most of the size.
  const mails = found.map((mail) => view(mail, learned, watches)).map(({ text, ...summary }) => summary);
  // Most serious first; then the one most like what you taught; then the nearest deadline.
  // A session that has ended goes after everything still open.
  const LAST = 8.64e15; // the latest date a JavaScript Date can hold
  const due = (mail) => (mail.severity.ended ? LAST : new Date(mail.deadline ?? mail.meeting?.at ?? LAST).getTime());
  mails.sort(
    (a, b) =>
      RANK[a.severity.level] - RANK[b.severity.level] || b.related.count - a.related.count || due(a) - due(b) || 0,
  );
  res.json(mails);
}

export async function getMail(req, res) {
  res.json(await viewOne(await findOr404(req.params.id)));
}

/** Saves a mail you pasted. These are the examples the app watches for. */
export async function createMail(req, res) {
  if (typeof req.body?.text === 'string') requireMail(req.body.text);
  const mail = await Mail.create({ ...pick(req.body, FIELDS), source: 'taught', confirmed: true, seen: true, receivedAt: new Date() });
  res.status(201).json(await viewOne(mail));
}

/** A mail from the Gmail scan. All are kept; the important ones are ranked on top. */
export async function ingestMail(req, res) {
  const { text, receivedAt } = readInput(req.body);
  const { gmailId, from, address } = req.body;
  if (typeof gmailId !== 'string' || !gmailId) throw new HttpError(400, '"gmailId" is required');

  // Checked before any work is done, so scanning the same mail again costs nothing. The one
  // exception is a mail saved with much less of its text than has now arrived.
  const existing = await Mail.findOne({ gmailId: { $eq: gmailId } });
  if (existing && text.length <= existing.text.length * 1.3) throw new HttpError(409, 'This mail was scanned before');

  const clean = (value) => (typeof value === 'string' ? value.trim().slice(0, 200) : '');
  const draft = await analyse(text, receivedAt, { from: clean(from), address: clean(address).toLowerCase() });
  if (existing) return res.json({ saved: true, mail: await viewOne(await complete(existing, draft)) });
  // A repeated gmailId is rejected by the unique index and becomes a 409.
  // The scan says whether Gmail already shows it as opened.
  const mail = await Mail.create({ ...pick(draft, FIELDS), gmailId, source: 'scanned', receivedAt, seen: req.body.opened === true });
  res.status(201).json({ saved: true, mail: await viewOne(mail) });
}

/** Fills in the rest of a mail, leaving alone whatever you have changed yourself. */
function complete(mail, draft) {
  mail.set({ text: draft.text });
  if (!mail.confirmed) mail.set({ deadline: draft.deadline, link: draft.link });
  if (mail.checklist.length === 0) mail.set({ checklist: draft.checklist });
  return mail.save();
}

export async function updateMail(req, res) {
  const mail = await findOr404(req.params.id);
  // An edit sends the time of the copy it loaded, so it cannot silently undo newer changes.
  const loadedAt = req.body?.updatedAt;
  if (loadedAt && loadedAt !== mail.updatedAt.toISOString()) {
    throw new HttpError(409, 'This changed somewhere else. Reload the page and try again.');
  }
  mail.set({ ...pick(req.body, FIELDS), confirmed: true });
  if (req.body?.teach === true) mail.set({ source: 'taught', important: true });
  await mail.save();
  res.json(await viewOne(mail));
}

// Opening a mail is not an edit: it leaves updatedAt alone, so nothing is retrained.
export async function markSeen(req, res) {
  await Mail.updateOne({ _id: req.params.id }, { seen: true }, { timestamps: false });
  res.status(204).end();
}

/** The extension lists what is still unread in Gmail; other scanned mail has been opened. */
export async function syncUnread(req, res) {
  const { since, ids } = req.body ?? {};
  const after = new Date(typeof since === 'string' ? since : NaN);
  if (Number.isNaN(after.getTime())) throw new HttpError(400, '"since" is not a valid date');
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
    throw new HttpError(400, '"ids" must be a list of Gmail ids');
  }
  await Mail.updateMany(
    { source: 'scanned', receivedAt: { $gte: after }, gmailId: { $nin: ids } },
    { seen: true },
    { timestamps: false },
  );
  res.status(204).end();
}

/** The extension names mail that was opened in Gmail since its last check. */
export async function markOpened(req, res) {
  const { ids } = req.body ?? {};
  if (!Array.isArray(ids) || ids.length > 5000 || !ids.every((id) => typeof id === 'string')) {
    throw new HttpError(400, '"ids" must be a list of Gmail ids');
  }
  await Mail.updateMany({ source: 'scanned', gmailId: { $in: ids } }, { seen: true }, { timestamps: false });
  res.status(204).end();
}

export async function addChecklistItem(req, res) {
  const mail = await findOr404(req.params.id);
  mail.checklist.push({ text: req.body?.text });
  mail.done = false; // new work means it is no longer finished
  await mail.save();
  res.status(201).json(await viewOne(mail));
}

export async function updateChecklistItem(req, res) {
  const mail = await findOr404(req.params.id);
  const item = mail.checklist.id(req.params.itemId);
  if (!item) throw new HttpError(404, 'Checklist item not found');
  if (typeof req.body?.done !== 'boolean') throw new HttpError(400, '"done" must be true or false');

  item.done = req.body.done;
  if (!item.done) mail.done = false;
  await mail.save();
  res.json(await viewOne(mail));
}

export async function deleteMail(req, res) {
  const deleted = await Mail.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, 'Mail not found');
  res.status(204).end();
}

/** What you have taught: by kind and by sender. */
export async function insights(req, res) {
  const count = (field) =>
    Mail.aggregate([
      { $match: { source: { $ne: 'scanned' }, [field]: { $nin: ['', null] } } },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]);
  const [categories, senders, total] = await Promise.all([
    count('category'),
    count('from'),
    Mail.countDocuments({ source: { $ne: 'scanned' } }),
  ]);
  res.json({ total, categories, senders });
}

/** `after` and `before` are times; returns the matching database condition, or null. */
function dateRange({ after, before }) {
  const range = {};
  for (const [name, value, operator] of [['after', after, '$gte'], ['before', before, '$lt']]) {
    if (value === undefined) continue;
    const date = new Date(typeof value === 'string' ? value : NaN);
    if (Number.isNaN(date.getTime())) throw new HttpError(400, `"${name}" is not a valid date`);
    range[operator] = date;
  }
  return Object.keys(range).length ? range : null;
}

function requireMail(text) {
  if (!looksLikeMail(text)) {
    throw new HttpError(400, 'That does not look like a mail. Paste the whole message, not just a line of it.');
  }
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
