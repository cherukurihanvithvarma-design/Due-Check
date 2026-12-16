import { useState } from 'react';
import { Link } from 'react-router-dom';
import { listFlagged, listScanLogs, removeFlagged } from '../api/mail.js';
import KeywordEditor from '../components/KeywordEditor.jsx';
import { Empty, ErrorMessage, Loading } from '../components/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { useTitle } from '../hooks/useTitle.js';
import { formatDate } from '../utils/date.js';

export default function FlaggedMail() {
  const emails = useLoad(listFlagged);
  const logs = useLoad(listScanLogs);
  const [actionError, setActionError] = useState(null);
  useTitle('Flagged mail');

  async function remove(id) {
    setActionError(null);
    try {
      await removeFlagged(id);
      emails.reload();
    } catch (failure) {
      setActionError(failure.message);
    }
  }

  return (
    <>
      <h1>Flagged mail</h1>
      <p className="muted">Only emails that matched your pinned words or senders, including ones in spam.</p>

      {emails.loading && <Loading />}
      <ErrorMessage message={emails.error} onRetry={emails.reload} />
      <ErrorMessage message={actionError} />
      {emails.data?.length === 0 && (
        <Empty>Nothing flagged yet. <Link to="/extension">Set up the extension</Link> to scan your mail.</Empty>
      )}

      <ul className="mail">
        {emails.data?.map((email) => (
          <li key={email._id}>
            <div className="heading">
              <h2>{email.subject}</h2>
              {email.folder === 'spam' && <span className="tag">Found in spam</span>}
            </div>
            <p>{email.sender}</p>
            <p className="muted">Received {formatDate(email.receivedAt)}</p>
            <p className="muted">{email.snippet}</p>
            <p className="muted">Matched: {email.matchedWords.join(', ')}</p>
            <div className="actions">
              <Link
                className="button primary"
                to="/assignments/new"
                state={{ emailText: `${email.subject}\n${email.snippet}`, receivedAt: email.receivedAt }}
              >
                Add to tracker
              </Link>
              <a className="button" href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(email.gmailId)}`} target="_blank" rel="noreferrer">
                Open in Gmail
              </a>
              <button type="button" onClick={() => remove(email._id)}>Dismiss</button>
            </div>
          </li>
        ))}
      </ul>

      <KeywordEditor />

      <section className="panel">
        <h2>Scan log</h2>
        {logs.loading && <Loading />}
        <ErrorMessage message={logs.error} onRetry={logs.reload} />
        {logs.data?.length === 0 && <p className="muted">No scans yet.</p>}
        <ul>
          {logs.data?.map((log) => (
            <li key={log._id}>{formatDate(log.scannedAt)}: {log.checked} checked, {log.flagged} newly flagged</li>
          ))}
        </ul>
      </section>
    </>
  );
}
