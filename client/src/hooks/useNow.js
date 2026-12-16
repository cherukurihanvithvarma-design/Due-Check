import { useEffect, useState } from 'react';

const HOUR = 3_600_000;

/** The current time, refreshed every second while something is under an hour away. */
export function useNow(times) {
  const [now, setNow] = useState(() => Date.now());
  const close = times.some((time) => time && Math.abs(new Date(time) - now) < HOUR);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), close ? 1000 : 30_000);
    return () => clearInterval(timer);
  }, [close]);

  return now;
}
