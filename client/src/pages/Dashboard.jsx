import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAssignments } from '../api/assignments.js';
import Countdown from '../components/Countdown.jsx';
import Pace from '../components/Pace.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { formatDate } from '../utils/date.js';

export default function Dashboard() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const load = useCallback(() => listAssignments({ status, search }), [status, search]);
  const { data, error, loading, reload } = useLoad(load);
  useTitle('');

  const filtered = status !== '' || search !== '';
  const open = data?.filter((a) => a.status !== 'submitted') ?? [];
  const submitted = data?.filter((a) => a.status === 'submitted') ?? [];
  // While searching or filtering, show a plain list and no highlighted item.
  const next = filtered ? null : open[0];
  const rest = next ? open.slice(1) : open;

  return (
    <>
      <div className="heading">
        <h1>{next ? 'Due next' : 'Assignments'}</h1>
        <Link to="/assignments/new" className="button primary">Add assignment</Link>
      </div>

      {loading && <Loading />}
      <ErrorMessage message={error} onRetry={reload} />
      {next && <NextUp assignment={next} />}

      {(filtered || data?.length > 1) && (
        <div className="filters">
          <input
            type="search"
            aria-label="Search by company or role"
            placeholder="Search company or role"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="submitted">Submitted</option>
          </select>
        </div>
      )}

      {data?.length === 0 && (
        <Empty>
          {filtered ? (
            <p>Nothing matches this search.</p>
          ) : (
            <>
              <h2>Nothing due yet</h2>
              <p>Paste the email that gave you the task, and you get a checklist and a countdown.</p>
              <p><Link to="/assignments/new" className="button">Paste an email</Link></p>
            </>
          )}
        </Empty>
      )}

      <Rows title={next ? 'Also open' : null} assignments={rest} />
      <Rows title="Submitted" assignments={submitted} />
    </>
  );
}

/** The most urgent unfinished assignment, with what is still missing. */
function NextUp({ assignment }) {
  const missing = assignment.checklist.filter((item) => !item.done);

  return (
    <section className="next">
      <Countdown deadline={assignment.deadline} status={assignment.status} />
      <h2><Link to={`/assignments/${assignment._id}`}>{assignment.company}</Link></h2>
      <p>{assignment.role}, due {formatDate(assignment.deadline)}</p>

      {missing.length > 0 && (
        <>
          <h3>Still missing</h3>
          <ul>
            {missing.slice(0, 3).map((item) => <li key={item._id}>{item.text}</li>)}
          </ul>
          {missing.length > 3 && <p className="muted">and {missing.length - 3} more</p>}
        </>
      )}
      {assignment.checklist.length > 0 && missing.length === 0 && (
        <p className="success">Everything is ticked. Send it, then mark it submitted.</p>
      )}
      <Pace assignment={assignment} />
    </section>
  );
}

function Rows({ title, assignments }) {
  if (assignments.length === 0) return null;

  return (
    <section>
      {title && <h2 className="section-title">{title}</h2>}
      <ul className="rows">
        {assignments.map((assignment) => (
          <li key={assignment._id}>
            <div>
              <h3><Link to={`/assignments/${assignment._id}`}>{assignment.company}</Link></h3>
              <p>{assignment.role}</p>
              <p className="muted">Due {formatDate(assignment.deadline)}</p>
            </div>
            <div className="row-status">
              <Countdown deadline={assignment.deadline} status={assignment.status} />
              <Pace assignment={assignment} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
