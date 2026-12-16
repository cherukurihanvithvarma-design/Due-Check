import { useState } from 'react';
import { LEVELS } from '../utils/categories.js';
import { formatDate, timeLeft } from '../utils/date.js';

/** The answer at a glance: what it is, how serious, by when, and the lines that matter. */
export default function Verdict({ mail }) {
  const { title, category, from, deadline, severity, highlights } = mail;
  const [now] = useState(() => Date.now());
  const late = severity.level === 'missed';

  return (
    <div className={`verdict ${severity.level}`}>
      <span className="flag">{LEVELS[severity.level]}</span>
      <p className="what">{title}</p>
      <p className="muted">
        {category}
        {from && ` from ${from}`}
      </p>
      {deadline ? (
        <p className="by">
          {late ? 'Was due ' : 'Finish by '}
          <strong>{formatDate(deadline)}</strong>
          {severity.level !== 'done' && <span>{timeLeft(deadline, now).label}</span>}
        </p>
      ) : (
        <p className="by">No deadline in this mail</p>
      )}
      {highlights.length > 0 && (
        <ul className="highlights">
          {highlights.map((line) => <li key={line}><mark>{line}</mark></li>)}
        </ul>
      )}
      {severity.reasons.length > 0 && !late && <p className="why">{severity.reasons.join('. ')}.</p>}
    </div>
  );
}
