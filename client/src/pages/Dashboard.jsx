import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAssignments } from '../api/assignments.js';
import Countdown from '../components/Countdown.jsx';
import Progress from '../components/Progress.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatDate } from '../utils/date.js';

export default function Dashboard() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const load = useCallback(() => listAssignments({ status, search }), [status, search]);
  const { data, error, loading, reload } = useLoad(load);
  const filtered = status !== '' || search !== '';
  // Unfinished work first. The sort is stable, so deadline order is kept within each group.
  const assignments = data && [...data].sort((a, b) => (a.status === 'submitted') - (b.status === 'submitted'));

  return (
    <>
      <div className="heading">
        <h1>Your assignments</h1>
        <Link to="/assignments/new" className="button primary">Add assignment</Link>
      </div>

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

      {loading && <Loading />}
      <ErrorMessage message={error} onRetry={reload} />
      {data?.length === 0 && (
        <Empty>
          {filtered ? 'Nothing matches this search.' : 'No assignments yet. Add one, or paste the email you received.'}
        </Empty>
      )}

      <ul className="cards">
        {assignments?.map((assignment) => (
          <li key={assignment._id} className="card">
            <div className="heading">
              <h2><Link to={`/assignments/${assignment._id}`}>{assignment.company}</Link></h2>
              <Countdown deadline={assignment.deadline} status={assignment.status} />
            </div>
            <p>{assignment.role}</p>
            <p className="muted">Due {formatDate(assignment.deadline)}</p>
            <Progress checklist={assignment.checklist} />
          </li>
        ))}
      </ul>
    </>
  );
}
