import { useState } from 'react';

/**
 * Two bars on the same scale: how much of the time has gone, and how much of the
 * work is done. If time is well ahead of work, you are falling behind.
 */
export default function Pace({ assignment }) {
  const [now] = useState(() => Date.now());
  const { checklist, createdAt, deadline, status } = assignment;
  if (checklist.length === 0) return <p className="muted">No checklist yet</p>;

  const done = checklist.filter((item) => item.done).length;
  const work = done / checklist.length;
  const start = new Date(createdAt).getTime();
  const total = new Date(deadline).getTime() - start;
  const time = total > 0 ? Math.min(Math.max((now - start) / total, 0), 1) : 1;
  const behind = status !== 'submitted' && time - work > 0.2;

  return (
    <div className={behind ? 'pace behind' : 'pace'}>
      <span>Work done</span>
      <meter min="0" max="1" value={work} aria-label="Work done" />
      <span>{done} of {checklist.length}</span>
      {status !== 'submitted' && (
        <>
          <span>Time used</span>
          <meter min="0" max="1" value={time} aria-label="Time used since you added it" />
          <span>{Math.round(time * 100)}%</span>
        </>
      )}
    </div>
  );
}
