import { useEffect, useState } from 'react';
import { timeLeft } from '../utils/date.js';

export default function Countdown({ deadline, status }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (status === 'submitted') return <span className="badge done">Submitted</span>;

  const { label, urgency } = timeLeft(deadline, now);
  return <span className={`badge ${urgency}`}>{label}</span>;
}
