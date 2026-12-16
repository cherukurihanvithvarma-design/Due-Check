import { useCallback } from 'react';
import { getInsights, listMails } from '../api/mails.js';
import MailList from '../components/MailList.jsx';
import PasteBox from '../components/PasteBox.jsx';
import { ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';

export default function Teach() {
  const load = useCallback(() => Promise.all([listMails(), getInsights()]), []);
  const { data, error, loading, reload } = useLoad(load);
  const [mails, insights] = data ?? [[], null];
  const taught = mails.filter((mail) => mail.source !== 'scanned');
  useTitle('Teach');

  return (
    <>
      <PasteBox onSaved={reload} />

      {loading && <Loading />}
      <ErrorMessage message={error} onRetry={reload} />

      {insights?.total > 0 && (
        <section className="learned">
          <h2>Watching for</h2>
          <Chips label="Senders" items={insights.senders} />
          <Chips label="Kinds of mail" items={insights.categories} />
        </section>
      )}

      {taught.length > 0 && (
        <section className="group taught">
          <h2>Mails you taught me ({insights?.total ?? taught.length})</h2>
          <MailList mails={taught} />
        </section>
      )}
    </>
  );
}

function Chips({ label, items }) {
  if (items.length === 0) return null;

  return (
    <>
      <h3>{label}</h3>
      <ul className="chips">
        {items.map((item) => (
          <li key={item._id}>
            {item._id} <span className="muted">{item.count}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
