import { Keywords } from '../models/Keywords.js';
import { ScanLog } from '../models/ScanLog.js';
import { HttpError } from '../utils/httpError.js';
import { pick } from '../utils/pick.js';

export async function getKeywords(req, res) {
  const saved = await Keywords.findById('pinned');
  res.json(saved ?? new Keywords());
}

export async function saveKeywords(req, res) {
  const { words, senders } = req.body ?? {};
  if (!Array.isArray(words) || !Array.isArray(senders)) {
    throw new HttpError(400, '"words" and "senders" must both be lists');
  }
  if (![...words, ...senders].every((entry) => typeof entry === 'string' && entry.length <= 100)) {
    throw new HttpError(400, 'Each word or sender must be text of at most 100 characters');
  }

  const keywords = (await Keywords.findById('pinned')) ?? new Keywords();
  keywords.words = clean(words);
  keywords.senders = clean(senders);
  res.json(await keywords.save());
}

export async function listScanLogs(req, res) {
  res.json(await ScanLog.find().sort({ scannedAt: -1 }).limit(20));
}

export async function createScanLog(req, res) {
  res.status(201).json(await ScanLog.create(pick(req.body, ['checked', 'flagged'])));
}

/** Drop blanks and repeats. */
function clean(list) {
  return [...new Set(list.map((entry) => entry.trim().toLowerCase()).filter(Boolean))];
}
