export const Loading = () => <p className="state" role="status">Loading…</p>;

export const Empty = ({ children }) => <div className="state">{children}</div>;

export function ErrorMessage({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="error" role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}
