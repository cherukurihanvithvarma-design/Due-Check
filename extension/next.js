// What the popup says about the most urgent unfinished assignment.
// The list arrives from the API already sorted by deadline.
export function describeNext(assignments, now = Date.now()) {
  const next = assignments.find((assignment) => assignment.status !== 'submitted');
  if (!next) {
    return { countdown: '', urgency: '', title: 'Nothing due', detail: 'Add an assignment to see it here.' };
  }

  const left = new Date(next.deadline).getTime() - now;
  const minutes = Math.floor(Math.abs(left) / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const time = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
  const open = next.checklist.filter((item) => !item.done).length;

  return {
    countdown: left < 0 ? `${time} late` : `${time} left`,
    urgency: left < 0 ? 'overdue' : left < 86_400_000 ? 'soon' : '',
    title: next.company,
    detail: open === 0 ? next.role : `${next.role}, ${open} ${open === 1 ? 'item' : 'items'} still open`,
  };
}
