import { HttpError } from '../utils/httpError.js';

/** The main business rule: nothing is "submitted" while a checklist item is open. */
export function assertCanSubmit(assignment) {
  if (assignment.status !== 'submitted') return;

  const open = assignment.checklist.filter((item) => !item.done).length;
  if (open > 0) {
    const noun = open === 1 ? 'item is' : 'items are';
    throw new HttpError(409, `Cannot mark as submitted: ${open} checklist ${noun} not done`);
  }
}
