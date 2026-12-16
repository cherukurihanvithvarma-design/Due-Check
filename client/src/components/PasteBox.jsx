import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { analyseMail, createMail } from '../api/mails.js';
import MailFields from './MailFields.jsx';
import { ErrorMessage } from './States.jsx';
import Verdict from './Verdict.jsx';

/** Says whether you have had this mail, or this kind of mail, before. */
function Familiar({ familiar }) {
  if (familiar.match === 'new') {
    return <p className="familiar">New to me. Check the kind below and keep it, so I know it next time.</p>;
  }
  return (
    <p className="familiar">
      {familiar.match === 'same' ? 'You already kept this mail: ' : 'I have seen this kind before, like '}
      <Link to={`/mails/${familiar.id}`}>{familiar.title}</Link>
    </p>
  );
}

/** Paste a mail and it is read straight away. Check the result, then keep it. */
export default function PasteBox({ onSaved }) {
  const location = useLocation();
  const navigate = useNavigate();
  const shared = new URLSearchParams(location.hash.slice(1)).get('email');
  const [text, setText] = useState(shared ?? '');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const read = useCallback(async (value) => {
    if (!value.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setDraft(await analyseMail({ text: value }));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }, []);

  // The extension hands over selected text after the #. Read it once, then tidy the address.
  useEffect(() => {
    if (!shared) return;
    analyseMail({ text: shared }).then(setDraft, (failure) => setError(failure.message));
    navigate('/', { replace: true });
  }, [shared, navigate]);

  function paste(event) {
    const pasted = event.clipboardData.getData('text');
    // Read at once when a whole mail lands in an empty box.
    if (!text.trim() && pasted.length > 40) read(pasted);
  }

  function clear() {
    setText('');
    setDraft(null);
    setError(null);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createMail(draft);
      clear();
      onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="paste">
      <label htmlFor="mail-text">Paste a mail</label>
      <textarea
        id="mail-text"
        rows={draft ? 4 : 6}
        maxLength={20000}
        placeholder="Drop the whole mail here. The deadline, link and what you have to do are picked out for you."
        value={text}
        onChange={(event) => setText(event.target.value)}
        onPaste={paste}
      />
      <ErrorMessage message={error} />
      {!draft && (
        <button type="button" className="primary" disabled={busy || !text.trim()} onClick={() => read(text)}>
          {busy ? 'Reading…' : 'Read this mail'}
        </button>
      )}

      {draft && (
        <form className="draft" onSubmit={save}>
          <Familiar familiar={draft.familiar} />
          <Verdict deadline={draft.deadline} severity={draft.severity} />
          {draft.clues.length > 0 && (
            <p className="muted">Looks like this kind of mail because of: {draft.clues.join(', ')}.</p>
          )}
          <MailFields mail={draft} onChange={setDraft} />
          {draft.checklist.length > 0 && (
            <>
              <h3>To send or do</h3>
              <ul>{draft.checklist.map((item) => <li key={item.text}>{item.text}</li>)}</ul>
            </>
          )}
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>Keep it</button>
            <button type="button" onClick={() => read(text)} disabled={busy}>Read again</button>
            <button type="button" onClick={clear}>Discard</button>
          </div>
        </form>
      )}
    </section>
  );
}
