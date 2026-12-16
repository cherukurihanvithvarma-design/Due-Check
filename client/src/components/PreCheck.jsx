import { useState } from 'react';
import { createWatch, deleteWatch, listWatches } from '../api/watches.js';
import { useLoad } from '../hooks/useLoad.js';
import { formatDate } from '../utils/date.js';
import { ErrorMessage } from './States.jsx';

/** Tell the app in plain words which mail you are waiting for. `onChange` re-ranks the list. */
export default function PreCheck({ onChange }) {
  const [open, setOpen] = useState(false);
  const [sentence, setSentence] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data: watches, reload } = useLoad(listWatches);

  async function run(action) {
    setError(null);
    setBusy(true);
    try {
      await action();
      reload();
      onChange();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function add(event) {
    event.preventDefault();
    run(async () => {
      await createWatch(sentence);
      setSentence('');
    });
  }

  return (
    <div className="precheck">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        🔔 Pre-intimation check{watches?.length ? ` (${watches.length})` : ''}
      </button>
      {open && (
        <div className="panel">
          <form className="add-item" onSubmit={add}>
            <input
              aria-label="What mail are you waiting for?"
              placeholder="I will get a mail from Accenture in the next 10 days"
              maxLength={300}
              value={sentence}
              onChange={(event) => setSentence(event.target.value)}
            />
            <button type="submit" className="primary" disabled={busy || !sentence.trim()}>Watch for it</button>
          </form>
          <ErrorMessage message={error} />
          <ul className="checklist">
            {watches?.map((watch) => (
              <li key={watch._id} className="watch">
                <span>
                  Watching for <strong>{watch.names.join(', ')}</strong> until {formatDate(watch.until)}
                  <span className="muted"> “{watch.sentence}”</span>
                </span>
                <button type="button" disabled={busy} onClick={() => run(() => deleteWatch(watch._id))}>Stop</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
