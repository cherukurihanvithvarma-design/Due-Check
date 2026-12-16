export default function Progress({ checklist }) {
  if (checklist.length === 0) return <p className="muted">No checklist</p>;

  const done = checklist.filter((item) => item.done).length;
  return (
    <label className="progress">
      <progress value={done} max={checklist.length} />
      <span>{done} of {checklist.length} done</span>
    </label>
  );
}
