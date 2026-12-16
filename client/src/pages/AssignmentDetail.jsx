import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteAssignment, getAssignment, setItemDone, updateAssignment } from '../api/assignments.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Countdown from '../components/Countdown.jsx';
import Pace from '../components/Pace.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { formatDate } from '../utils/date.js';

export default function AssignmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const load = useCallback(() => getAssignment(id), [id]);
  const { data: assignment, error, loading, reload, setData } = useLoad(load);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [newItem, setNewItem] = useState('');
  useTitle(assignment?.company);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;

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

  async function addItem(event) {
    event.preventDefault();
    const text = newItem.trim();
    if (!text) return;

    const changes = { checklist: [...assignment.checklist, { text }] };
    // New work means it is no longer finished.
    if (assignment.status === 'submitted') changes.status = 'in_progress';
    if (await run(() => updateAssignment(id, changes))) setNewItem('');
  }

  function remove() {
    setConfirming(false);
    run(async () => {
      await deleteAssignment(id);
      navigate('/');
    });
  }

  const open = assignment.checklist.filter((item) => !item.done).length;
  const submitted = assignment.status === 'submitted';

  return (
    <article>
      <p><Link to="/">All assignments</Link></p>
      <Countdown deadline={assignment.deadline} status={assignment.status} />
      <h1>{assignment.company}</h1>
      <p>{assignment.role}, due {formatDate(assignment.deadline)}</p>
      {assignment.link && (
        <p><a href={assignment.link} target="_blank" rel="noreferrer">{assignment.link}</a></p>
      )}
      {assignment.notes && <p className="notes">{assignment.notes}</p>}
      <Pace assignment={assignment} />

      <section className="panel">
        <h2>What to submit</h2>
        <ul className="checklist">
          {assignment.checklist.map((item) => (
            <li key={item._id}>
              <label>
                <input
                  type="checkbox"
                  checked={item.done}
                  disabled={busy}
                  onChange={(event) => run(() => setItemDone(id, item._id, event.target.checked))}
                />
                <span className={item.done ? 'struck' : ''}>{item.text}</span>
              </label>
            </li>
          ))}
        </ul>
        <form className="add-item" onSubmit={addItem}>
          <input
            aria-label="New checklist item"
            placeholder="Add something you have to send"
            maxLength={500}
            value={newItem}
            onChange={(event) => setNewItem(event.target.value)}
          />
          <button type="submit" disabled={busy || !newItem.trim()}>Add</button>
        </form>
      </section>

      <ErrorMessage message={actionError} />

      <div className="actions">
        {submitted ? (
          <button type="button" disabled={busy} onClick={() => run(() => updateAssignment(id, { status: 'in_progress' }))}>
            Reopen
          </button>
        ) : (
          <button type="button" className="primary" disabled={busy || open > 0} onClick={() => run(() => updateAssignment(id, { status: 'submitted' }))}>
            Mark as submitted
          </button>
        )}
        <Link to={`/assignments/${id}/edit`} className="button">Edit</Link>
        <button type="button" className="danger" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>
      </div>
      {!submitted && open > 0 && (
        <p className="muted">Tick the remaining {open} to mark this as submitted.</p>
      )}

      <ConfirmDialog
        open={confirming}
        title={`Delete ${assignment.company}?`}
        message="The assignment and its checklist will be removed. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
