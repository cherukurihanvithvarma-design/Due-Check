import { FlaggedEmail } from '../models/FlaggedEmail.js';
import { HttpError } from '../utils/httpError.js';
import { pick } from '../utils/pick.js';

const FIELDS = ['gmailId', 'sender', 'subject', 'snippet', 'folder', 'receivedAt', 'matchedWords', 'score'];

export async function listFlagged(req, res) {
  res.json(await FlaggedEmail.find().sort({ receivedAt: -1 }).limit(200));
}

export async function createFlagged(req, res) {
  // A repeated gmailId is rejected by the unique index and becomes a 409.
  res.status(201).json(await FlaggedEmail.create(pick(req.body, FIELDS)));
}

export async function deleteFlagged(req, res) {
  const deleted = await FlaggedEmail.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, 'Flagged email not found');
  res.status(204).end();
}
