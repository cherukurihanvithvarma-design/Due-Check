import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, timeLeft } from '../utils/date.js';
import { linkFlag } from '../utils/flags.js';

/** Mails as inbox rows: sender, subject and a key line, then the time that is left. */
export default function MailList({ mails }) {
  const [now] = useState(() => Date.now());

  return (
    <ul className="mail-list">
      {mails.map((mail) => {
        const { level } = mail.severity;
        const past = level === 'done' || level === 'missed';
        const flag = linkFlag(mail, now);
        const due = mail.deadline ?? mail.meeting?.at;

        return (
          <li key={mail._id} className={level}>
            <Link to={`/mails/${mail._id}`}>
              <span className="sender">{mail.from || mail.category}</span>
              <span className="summary">
                <span className="title">{mail.title}</span>
                <span className="snippet">{mail.highlights[0] ?? mail.category}</span>
              </span>
              {flag && <span className={flag.expired ? 'chip expired' : 'chip'} title={flag.hint}>{flag.label}</span>}
              {due && (
                <span className="when" title={formatDate(due)}>
                  {past ? formatDate(due) : timeLeft(due, now).label}
                </span>
              )}
            </Link>
            {flag && !flag.expired && mail.meeting && (
              <a className="join" href={mail.meeting.link} target="_blank" rel="noreferrer">Join</a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
