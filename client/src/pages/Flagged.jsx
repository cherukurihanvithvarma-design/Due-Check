import { Link } from 'react-router-dom';
import { listMails } from '../api/mails.js';
import MailList from '../components/MailList.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { LEVELS } from '../utils/categories.js';

const HEADINGS = { ...LEVELS, low: 'Everything else' };
// Important first, ordinary mail below it, and what has already passed at the very bottom.
const ORDER = ['high', 'medium', 'low', 'missed'];

export default function Flagged() {
  const { data, error, loading, reload } = useLoad(listMails);
  const mails = (data ?? []).filter((mail) => mail.severity.level !== 'done');
  useTitle('Flagged');

  return (
    <>
      <h1>Flagged</h1>
      <p className="muted">Important mail glows at the top. The rest waits below.</p>

      {loading && <Loading />}
      <ErrorMessage message={error} onRetry={reload} />
      {data && mails.length === 0 && (
        <p className="state">
          Nothing needs you right now. <Link to="/teach">Teach me a mail</Link> and I will watch for others like it.
        </p>
      )}

      {ORDER.map((level) => {
        const group = mails.filter((mail) => mail.severity.level === level);
        return (
          group.length > 0 && (
            <section key={level} className={`group ${level}`}>
              <h2>{HEADINGS[level]}</h2>
              <MailList mails={group} showHighlights />
            </section>
          )
        );
      })}
    </>
  );
}
