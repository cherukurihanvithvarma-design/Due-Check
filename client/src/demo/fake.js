// The demo website has no server. These answers come from a file made by `npm run demo-data`:
// made-up mail that went through the real server code. Ticking, marking done and starring work
// until you reload; everything else is read-only.
import snapshot from './snapshot.json';

const mails = structuredClone(snapshot.mails);
const details = structuredClone(snapshot.details);

const readOnly = () => {
  throw new Error('This demo is read-only. Run the app on your own computer to paste your own mail.');
};

/** Applies a change to the mail in the list and in its detail, so both stay the same. */
function change(id, edit) {
  const detail = details[id] ?? readOnly();
  const listed = mails.find((mail) => mail._id === id);
  for (const target of [detail, listed]) edit(target);
  return detail;
}

function markDone(mail, done) {
  mail.done = done;
  if (done) mail.severity = { level: 'done', reasons: [] };
}

export async function demoRequest(path, { method = 'GET', body } = {}) {
  const [route] = path.split('?');
  const [, , id, part, itemId] = route.split('/'); // "", "mails", id, "checklist", itemId

  if (route === '/watches' && method === 'GET') return snapshot.watches;
  if (route === '/mails/insights') return snapshot.insights;
  if (route === '/mails' && method === 'GET') return mails;

  if (route.startsWith('/mails/') && id && !part) {
    if (method === 'GET') return details[id] ?? readOnly();
    if (method === 'PATCH' && ('done' in body || 'important' in body) && Object.keys(body).length === 1) {
      return change(id, (mail) => {
        if ('done' in body) markDone(mail, body.done);
        else mail.important = body.important;
      });
    }
  }
  if (part === 'seen') return null;
  if (part === 'checklist' && itemId && method === 'PATCH') {
    return change(id, (mail) => {
      const item = mail.checklist?.find((entry) => entry._id === itemId);
      if (item) item.done = body.done;
    });
  }
  return readOnly();
}
