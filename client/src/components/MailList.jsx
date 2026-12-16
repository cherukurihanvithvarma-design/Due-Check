import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, timeLeft } from '../utils/date.js';

/** Mails as rows: what it is, who sent it, when it is due and, if asked, its key lines. */
export default function MailList({ mails, showHighlights }) {
  const [now] = useState(() => Date.now());

  return (
    <ul className="mail-list">
      {mails.map((mail) => {
        const { level } = mail.severity;
        const past = level === 'done' || level === 'missed';
        const { count } = mail.related;

        return (
          <li key={mail._id} className={level}>
            <Link to={`/mails/${mail._id}`}>
              <span className="title">{mail.title}</span>
              <span className="muted">
                {mail.category}
                {mail.from && ` from ${mail.from}`}
                {showHighlights && count > 0 && `, like ${count} you taught me`}
              </span>
              {mail.deadline && (
                <span className="when">
                  {past ? formatDate(mail.deadline) : timeLeft(mail.deadline, now).label}
                  {!past && <small>{formatDate(mail.deadline)}</small>}
                </span>
              )}
              {showHighlights && mail.highlights.length > 0 && (
                <span className="lines">
                  {mail.highlights.slice(0, 2).map((line) => <span key={line}>{line}</span>)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
