import { Assignment, STATUSES } from '../models/Assignment.js';
import { assertCanSubmit } from '../services/assignmentRules.js';
import { parseEmail } from '../services/emailParser.js';
import { HttpError } from '../utils/httpError.js';
import { pick } from '../utils/pick.js';

const FIELDS = ['company', 'role', 'deadline', 'status', 'link', 'notes', 'checklist'];

// Express 5 passes errors from async handlers to the error handler by itself.

export async function listAssignments(req, res) {
  const { status, search } = req.query;
  const filter = {};

  if (status) {
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status filter');
    filter.status = status;
  }
  if (typeof search === 'string' && search.trim()) {
    // Escape the text so it is searched literally and not as a regular expression.
    const literal = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ company: literal }, { role: literal }];
  }

  res.json(await Assignment.find(filter).sort({ deadline: 1 }));
}

export async function getAssignment(req, res) {
  res.json(await findOr404(req.params.id));
}

export async function createAssignment(req, res) {
  const assignment = new Assignment(pick(req.body, FIELDS));
  await assignment.validate();
  assertCanSubmit(assignment);
  res.status(201).json(await assignment.save());
}

export async function updateAssignment(req, res) {
  const assignment = await findOr404(req.params.id);
  // An edit form sends the time of the copy it loaded, so it cannot silently undo newer changes.
  const loadedAt = req.body?.updatedAt;
  if (loadedAt && loadedAt !== assignment.updatedAt.toISOString()) {
    throw new HttpError(409, 'This assignment changed somewhere else. Reload the page and try again.');
  }
  assignment.set(pick(req.body, FIELDS));
  await assignment.validate();
  assertCanSubmit(assignment);
  res.json(await assignment.save());
}

/** Adds one item without resending the list, so ticks made elsewhere are kept. */
export async function addChecklistItem(req, res) {
  const assignment = await findOr404(req.params.id);
  assignment.checklist.push({ text: req.body?.text });
  // New work means it is no longer finished.
  if (assignment.status === 'submitted') assignment.status = 'in_progress';
  res.status(201).json(await assignment.save());
}

export async function updateChecklistItem(req, res) {
  const assignment = await findOr404(req.params.id);
  const item = assignment.checklist.id(req.params.itemId);
  if (!item) throw new HttpError(404, 'Checklist item not found');
  if (typeof req.body?.done !== 'boolean') throw new HttpError(400, '"done" must be true or false');

  item.done = req.body.done;
  // Ticking something off means work has started.
  if (item.done && assignment.status === 'todo') assignment.status = 'in_progress';
  // Re-opening an item means the work is no longer finished.
  if (!item.done && assignment.status === 'submitted') assignment.status = 'in_progress';
  res.json(await assignment.save());
}

export async function deleteAssignment(req, res) {
  const deleted = await Assignment.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, 'Assignment not found');
  res.status(204).end();
}

/** Returns a draft only. Nothing is saved until the user submits the form. */
export function parseAssignmentEmail(req, res) {
  const { text, receivedAt } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, 'Paste the email text first');

  const received = receivedAt ? new Date(receivedAt) : new Date();
  if (Number.isNaN(received.getTime())) throw new HttpError(400, 'receivedAt is not a valid date');

  res.json(parseEmail(text, received));
}

async function findOr404(id) {
  const assignment = await Assignment.findById(id);
  if (!assignment) throw new HttpError(404, 'Assignment not found');
  return assignment;
}
