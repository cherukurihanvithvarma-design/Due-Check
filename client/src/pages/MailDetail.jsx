import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addItem, deleteMail, getMail, markSeen, setItemDone, updateMail } from '../api/mails.js';
import ItemText from '../components/ItemText.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import MailFields from '../components/MailFields.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import Verdict from '../components/Verdict.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { gmailUrl, linkFlag } from '../utils/flags.js';

export default function MailDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const load = useCallback(() => getMail(id), [id]);
  const { data: mail, error, loading, reload, setData } = useLoad(load);
  const [edits, setEdits] = useState(null); // unsaved changes to the fields
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [now] = useState(() => Date.now());
  useTitle(mail?.title);
  useEffect(() => {
    markSeen(id).catch(() => {}); // only affects ranking, so a failure can pass quietly
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;

  const isImportant = ['high', 'medium'].includes(mail.severity.level);

  const expired = linkFlag(mail, now)?.expired;
  const openLink = mail.meeting?.link ?? mail.link;

  // Run a change, show the saved result, and report any failure.
  async function run(action) {
    setActionError(null);
    setBusy(true);
    try {
      const saved = await action();
      if (saved) setData(saved);
      return true;
    } catch (failure) {
      setActionError(failure.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveEdits(event) {
    event.preventDefault();
    const { title, from, category, deadline, link, updatedAt } = edits;
    if (await run(() => updateMail(id, { title, from, category, deadline, link, updatedAt }))) setEdits(null);
  }

  async function submitItem(event) {
    event.preventDefault();
    const text = newItem.trim();
    if (text && (await run(() => addItem(id, text)))) setNewItem('');
  }

  function remove() {
    setConfirming(false);
    run(async () => {
      await deleteMail(id);
      navigate('/');
    });
  }

  return (
    <article>
      <p><Link to="/">Back to flagged mail</Link></p>
      <h1>{mail.title}</h1>
      <Verdict key={mail.updatedAt} mail={mail} />
      <div className="actions">
        {openLink && !expired && (
          <a className="button primary" href={openLink} target="_blank" rel="noreferrer">
            {mail.meeting ? 'Join meeting' : 'Open the link'}
          </a>
        )}
        <a className="button" href={gmailUrl(mail)} target="_blank" rel="noreferrer">View in Gmail</a>
      </div>
      {openLink && expired && (
        <p className="muted">
          The link’s time has passed. <a href={openLink} target="_blank" rel="noreferrer">Open it anyway</a>
        </p>
      )}
      <ErrorMessage message={actionError} />

      <section className="panel todo">
        <h2>Your to-do list</h2>
        <p className="muted">
          {mail.checklist.length > 0 ? 'Picked out of the mail. ' : ''}Tick a step when you finish it. It is only for you; nothing is sent.
        </p>
        <ul className="checklist">
          {mail.checklist.map((item) => (
            <li key={item._id}>
              <label>
                <input
                  type="checkbox"
                  checked={item.done}
                  disabled={busy || edits !== null}
                  onChange={(event) => run(() => setItemDone(id, item._id, event.target.checked))}
                />
                <span className={item.done ? 'struck' : ''}><ItemText text={item.text} /></span>
              </label>
            </li>
          ))}
        </ul>
        <form className="add-item" onSubmit={submitItem}>
          <input
            aria-label="Add a step"
            placeholder="Add a step"
            maxLength={500}
            value={newItem}
            onChange={(event) => setNewItem(event.target.value)}
          />
          <button type="submit" disabled={busy || edits !== null || !newItem.trim()}>Add</button>
        </form>
      </section>

      <form className="panel" onSubmit={saveEdits}>
        <h2>Details</h2>
        <MailFields mail={edits ?? mail} onChange={setEdits} />
        {edits && (
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>Save changes</button>
            <button type="button" onClick={() => setEdits(null)}>Undo</button>
          </div>
        )}
      </form>

      <div className="actions">
        <button type="button" className="primary" disabled={busy || edits !== null} onClick={() => run(() => updateMail(id, { done: !mail.done }))}>
          {mail.done ? 'Reopen' : 'Mark as done'}
        </button>
        <button
          type="button"
          disabled={busy || edits !== null}
          onClick={() => run(() => updateMail(id, { important: !isImportant }))}
        >
          {isImportant ? 'Not important' : 'Mark important'}
        </button>
        {mail.source === 'scanned' && (
          <button type="button" disabled={busy || edits !== null} onClick={() => run(() => updateMail(id, { teach: true }))}>
            Watch for mail like this
          </button>
        )}
        <button type="button" className="danger" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Delete this mail?"
        message="It will be removed, and the app will no longer learn from it."
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
