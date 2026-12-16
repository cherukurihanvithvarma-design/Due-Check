import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteAssignment, getAssignment, setItemDone, updateAssignment } from '../api/assignments.js';
import Countdown from '../components/Countdown.jsx';
import Progress from '../components/Progress.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatDate } from '../utils/date.js';

export default function AssignmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const load = useCallback(() => getAssignment(id), [id]);
  const { data: assignment, error, loading, reload, setData } = useLoad(load);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} onRetry={reload} />;

  // Run a change, show the saved result, and report any failure.
  async function run(action) {
    setActionError(null);
    setBusy(true);
    try {
      const saved = await action();
      if (saved) setData(saved);
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    if (!window.confirm(`Delete the ${assignment.company} assignment? This cannot be undone.`)) return;
    run(async () => {
      await deleteAssignment(id);
      navigate('/');
    });
  }

  const open = assignment.checklist.filter((item) => !item.done).length;

  return (
    <article className="card">
      <div className="heading">
        <h1>{assignment.company}</h1>
        <Countdown deadline={assignment.deadline} status={assignment.status} />
      </div>
      <p>{assignment.role}</p>
      <p className="muted">Due {formatDate(assignment.deadline)}</p>
      {assignment.link && (
        <p><a href={assignment.link} target="_blank" rel="noreferrer">{assignment.link}</a></p>
      )}
      {assignment.notes && <p className="notes">{assignment.notes}</p>}

      <h2>Checklist</h2>
      <Progress checklist={assignment.checklist} />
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

      <label className="field">
        Status
        <select
          value={assignment.status}
          disabled={busy}
          onChange={(event) => run(() => updateAssignment(id, { status: event.target.value }))}
        >
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="submitted">Submitted</option>
        </select>
      </label>
      {open > 0 && <p className="muted">{open} left before this can be marked as submitted.</p>}
      <ErrorMessage message={actionError} />

      <div className="actions">
        <Link to={`/assignments/${id}/edit`} className="button">Edit</Link>
        <button type="button" className="danger" disabled={busy} onClick={remove}>Delete</button>
      </div>
    </article>
  );
}
