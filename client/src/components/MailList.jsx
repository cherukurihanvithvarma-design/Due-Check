import { useState } from 'react';
import { Link } from 'react-router-dom';
import { markSeen, updateMail } from '../api/mails.js';
import { useNow } from '../hooks/useNow.js';
import { arrived, formatDate } from '../utils/date.js';
import { gmailUrl, linkFlag } from '../utils/flags.js';
import { ErrorMessage } from './States.jsx';

/** The same sender always gets the same colour. */
const hue = (name) => [...name].reduce((sum, letter) => sum + letter.charCodeAt(0) * 7, 0) % 360;

/**
 * Mails as inbox rows. Resting on a row swaps its date for quick actions, which appear
 * when `onChange` is given.
 */
export default function MailList({ mails, onChange }) {
  const now = useNow(mails.map((mail) => mail.deadline ?? mail.meeting?.at));
  const [error, setError] = useState(null);

  async function change(id, body) {
    setError(null);
    try {
      await updateMail(id, body);
      onChange();
    } catch (failure) {
      setError(failure.message);
    }
  }

  // Opening a mail in Gmail marks it as seen here too. A failure only means it stays unseen.
  const openedInGmail = (id) => markSeen(id).then(onChange, () => {});

  return (
    <>
      <ErrorMessage message={error} />
      <ul className="mail-list">
        {mails.map((mail) => {
          const flag = linkFlag(mail, now);
          const sender = mail.from || mail.category;
          const starred = mail.important === true;
          const arrivedAt = mail.receivedAt ?? mail.createdAt;

          return (
            <li key={mail._id} className={mail.severity.level}>
              <Link to={`/mails/${mail._id}`}>
                <span className="avatar" style={{ '--hue': hue(sender) }} aria-hidden="true">
                  {sender.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? '?'}
                </span>
                <span className="sender">{sender}</span>
                <span className="summary">
                  <span className="title">{mail.title}</span>
                  <span className="snippet">{mail.highlights[0] ?? mail.category}</span>
                </span>
                {mail.severity.urgent && <span className="chip hot">🚨 Act now</span>}
                {mail.expected && <span className="chip warm">🔔 You expected this</span>}
                {flag && (
                  <span className={`chip ${flag.tone}`}>
                    <span aria-hidden="true">{flag.emoji}</span> {flag.label}
                    <span className="tip" role="tooltip">{flag.hint}</span>
                  </span>
                )}
              </Link>
              {flag && !flag.expired && mail.meeting && (
                <a className="join" href={mail.meeting.link} target="_blank" rel="noreferrer">Join</a>
              )}
              <span className="side">
                <time title={formatDate(arrivedAt)}>{arrived(arrivedAt, now)}</time>
                {onChange && (
                  <span className="quick">
                    <button type="button" title="Done with it" aria-label="Mark as done"
                      onClick={() => change(mail._id, { done: true })}>✓</button>
                    <button type="button" title={starred ? 'Remove star' : 'Important to me'}
                      aria-label="Important to me" aria-pressed={starred}
                      onClick={() => change(mail._id, { important: starred ? null : true })}>
                      {starred ? '★' : '☆'}
                    </button>
                    <a title="Open in Gmail" aria-label="Open in Gmail" href={gmailUrl(mail)}
                      target="_blank" rel="noreferrer" onClick={() => openedInGmail(mail._id)}>↗</a>
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
