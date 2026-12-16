import { useState } from 'react';
import { LEVELS } from '../utils/categories.js';
import { formatDate, timeLeft } from '../utils/date.js';

/** The answer at a glance: how serious, and by when it has to be done. */
export default function Verdict({ deadline, severity }) {
  const [now] = useState(() => Date.now());
  const late = severity.level === 'missed';

  return (
    <div className={`verdict ${severity.level}`}>
      <span className="flag">{LEVELS[severity.level]}</span>
      {deadline ? (
        <p className="by">
          {late ? 'Was due ' : 'Finish by '}
          <strong>{formatDate(deadline)}</strong>
          {severity.level !== 'done' && <span>{timeLeft(deadline, now).label}</span>}
        </p>
      ) : (
        <p className="by">No deadline in this mail</p>
      )}
      {severity.reasons.length > 0 && !late && <p className="why">{severity.reasons.join('. ')}.</p>}
    </div>
  );
}
