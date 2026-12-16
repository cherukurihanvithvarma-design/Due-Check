import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { getInsights, listMails } from '../api/mails.js';
import PasteBox from '../components/PasteBox.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { LEVELS } from '../utils/categories.js';
import { formatDate, timeLeft } from '../utils/date.js';

export default function Home() {
  const load = useCallback(() => Promise.all([listMails(), getInsights()]), []);
  const { data, error, loading, reload } = useLoad(load);
  const [mails, insights] = data ?? [[], null];
  useTitle('');

  return (
    <>
      <PasteBox onSaved={reload} />

      {loading && <Loading />}
      <ErrorMessage message={error} onRetry={reload} />
      {data && mails.length === 0 && (
        <p className="state">Mails you keep show up here, the most serious first.</p>
      )}

      {Object.entries(LEVELS).map(([level, label]) => (
        <Group key={level} level={level} label={label} mails={mails.filter((m) => m.severity.level === level)} />
      ))}

      {insights?.total > 0 && <Learned insights={insights} />}
    </>
  );
}

function Group({ level, label, mails }) {
  const [now] = useState(() => Date.now());
  if (mails.length === 0) return null;

  return (
    <section className={`group ${level}`}>
      <h2>{label}</h2>
      <ul>
        {mails.map((mail) => (
          <li key={mail._id}>
            <Link to={`/mails/${mail._id}`}>
              <span className="title">{mail.title}</span>
              <span className="muted">
                {mail.category}
                {mail.from && ` from ${mail.from}`}
              </span>
              {mail.deadline && (
                <span className="when">
                  {level === 'done' || level === 'missed' ? formatDate(mail.deadline) : timeLeft(mail.deadline, now).label}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shows what the app has picked up from the mail you kept. */
function Learned({ insights }) {
  const list = (items, name) => items.map((item) => `${name(item._id)} (${item.count})`).join(', ');

  return (
    <section className="learned">
      <h2>Learned from your mail</h2>
      <p>{insights.total} kept. Mostly: {list(insights.categories, (id) => id)}.</p>
      {insights.senders.length > 0 && <p>You hear most from {list(insights.senders, (id) => id)}.</p>}
      <p className="muted">Change the kind of a mail if it is wrong. The next paste will take that into account.</p>
    </section>
  );
}
