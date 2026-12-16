import { useState } from 'react';
import { parseEmail } from '../api/assignments.js';
import { toInputValue } from '../utils/date.js';
import { ErrorMessage } from './States.jsx';

/** Paste an assignment email and get a draft to review. */
export default function EmailImport({ initialText = '', initialReceivedAt, onDraft }) {
  const [text, setText] = useState(initialText);
  const [receivedAt, setReceivedAt] = useState(() => toInputValue(initialReceivedAt ?? new Date()));
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  async function read() {
    setError(null);
    setMessage(null);
    try {
      const draft = await parseEmail({
        text,
        receivedAt: receivedAt ? new Date(receivedAt).toISOString() : undefined,
      });
      onDraft(draft);
      setMessage(
        `Found ${draft.checklist.length} checklist ${draft.checklist.length === 1 ? 'item' : 'items'}${draft.deadline ? ' and a deadline' : ', but no deadline'}. Check everything below before saving.`,
      );
    } catch (failure) {
      setError(failure.message);
    }
  }

  return (
    <details className="card" open={Boolean(initialText) || undefined}>
      <summary>Paste the email</summary>
      <label className="field">
        Email text
        <textarea rows="6" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <label className="field">
        Received on
        <input type="datetime-local" value={receivedAt} onChange={(event) => setReceivedAt(event.target.value)} />
      </label>
      <button type="button" onClick={read} disabled={!text.trim()}>Fill the form</button>
      {message && <p className="success" role="status">{message}</p>}
      <ErrorMessage message={error} />
    </details>
  );
}
