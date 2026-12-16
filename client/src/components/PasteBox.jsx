import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { analyseMail, createMail } from '../api/mails.js';
import MailFields from './MailFields.jsx';
import { ErrorMessage } from './States.jsx';
import Verdict from './Verdict.jsx';

/** Starts the tick box at the app's own guess; you have the last word. */
const withMark = (draft) => ({ ...draft, important: ['high', 'medium'].includes(draft.severity.level) });

/** Says whether you have had this mail, or this kind of mail, before. */
function Familiar({ familiar }) {
  if (familiar.match === 'new') {
    return <p className="familiar">New to me. Check the kind below and remember it, so I know it next time.</p>;
  }
  return (
    <p className="familiar">
      {familiar.match === 'same' ? 'You already taught me this mail: ' : 'I have seen this kind before, like '}
      <Link to={`/mails/${familiar.id}`}>{familiar.title}</Link>
    </p>
  );
}

/** Paste a mail and it is read straight away. Check the result, then teach it. */
export default function PasteBox({ onSaved }) {
  const location = useLocation();
  const navigate = useNavigate();
  const shared = new URLSearchParams(location.hash.slice(1)).get('email');
  const [text, setText] = useState(shared ?? '');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [remembered, setRemembered] = useState(null);

  const read = useCallback(async (value) => {
    if (!value.trim()) return;
    setBusy(true);
    setError(null);
    setRemembered(null);
    try {
      setDraft(withMark(await analyseMail({ text: value })));
    } catch (failure) {
      setDraft(null);
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }, []);

  // The extension hands over selected text after the #. Read it once, then tidy the address.
  useEffect(() => {
    if (!shared) return;
    analyseMail({ text: shared }).then((result) => setDraft(withMark(result)), (failure) => setError(failure.message));
    navigate('/teach', { replace: true });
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
      const saved = await createMail(draft);
      clear();
      setRemembered(saved);
      onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="paste">
      <label htmlFor="mail-text">Teach me a mail</label>
      <p className="muted">I note who sent it and how it reads, then flag mail like it.</p>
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
      {remembered && (
        <p className="familiar" role="status">
          Remembered <Link to={`/mails/${remembered._id}`}>{remembered.title}</Link>. I will watch for mail like it.
        </p>
      )}
      {!draft && (
        <button type="button" className="primary" disabled={busy || !text.trim()} onClick={() => read(text)}>
          {busy ? 'Reading…' : 'Read this mail'}
        </button>
      )}

      {draft && (
        <form className="draft" onSubmit={save}>
          <Familiar familiar={draft.familiar} />
          <Verdict mail={draft} />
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
          <label className="mark-important">
            <input
              type="checkbox"
              checked={draft.important}
              onChange={(event) => setDraft({ ...draft, important: event.target.checked })}
            />
            Mail like this is important to me
          </label>
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>Remember this mail</button>
            <button type="button" onClick={() => read(text)} disabled={busy}>Read again</button>
            <button type="button" onClick={clear}>Discard</button>
          </div>
        </form>
      )}
    </section>
  );
}
