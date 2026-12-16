import { useEffect, useRef } from 'react';

/** Built on the browser's <dialog>, which traps focus and closes on Escape by itself. */
export default function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }) {
  const ref = useRef(null);

  useEffect(() => {
    if (open && !ref.current.open) ref.current.showModal();
    if (!open && ref.current.open) ref.current.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onCancel} aria-labelledby="confirm-title">
      <h2 id="confirm-title">{title}</h2>
      <p>{message}</p>
      <div className="actions">
        <button type="button" className="danger solid" onClick={onConfirm}>{confirmLabel}</button>
        <button type="button" onClick={onCancel}>Keep it</button>
      </div>
    </dialog>
  );
}
