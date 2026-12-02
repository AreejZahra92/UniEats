import { useEffect, useState } from 'react';

export const Toggle = ({ checked, onChange, disabled, label }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`toggle ${checked ? 'on' : ''}`} disabled={disabled} onClick={() => onChange(!checked)}><i /></button>
);

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

/** A destructive action that needs a second click, without using a browser pop-up. */
export function ConfirmButton({ label, confirmLabel = 'Yes', onConfirm, disabled, className = 'linkbtn danger' }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!ask) return <button type="button" className={className} disabled={disabled} onClick={() => setAsk(true)}>{label}</button>;
  return (
    <span className="confirm-inline">
      <span className="meta">Sure?</span>
      <button type="button" className="linkbtn danger" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); setAsk(false); } }}>{busy ? '…' : confirmLabel}</button>
      <button type="button" className="linkbtn" onClick={() => setAsk(false)}>No</button>
    </span>
  );
}

export const Field = ({ label, error, hint, children, htmlFor }) => (
  <div className={`field ${error ? 'has-error' : ''}`}>
    <label htmlFor={htmlFor}>{label}</label>
    {children}
    {error ? <div className="err">{error}</div> : hint && <div className="hint">{hint}</div>}
  </div>
);
