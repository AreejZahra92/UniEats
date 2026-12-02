import { fmtDateTime } from '../utils/format';

const CLASS = {
  Pending: 's-pending', Accepted: 's-accepted', Preparing: 's-preparing',
  'Ready for Pickup': 's-ready', Completed: 's-completed', Cancelled: 's-cancelled',
};

export const StatusBadge = ({ status }) => <span className={`status-badge ${CLASS[status] || ''}`}>{status}</span>;

const STEPS = ['Pending', 'Accepted', 'Preparing', 'Ready for Pickup', 'Completed'];
const STEP_LABEL = { Pending: 'Placed', Accepted: 'Accepted', Preparing: 'Preparing', 'Ready for Pickup': 'Ready', Completed: 'Collected' };

export function OrderTracker({ status, history = [] }) {
  if (status === 'Cancelled') return null;
  const idx = STEPS.indexOf(status);
  const at = Object.fromEntries(history.map((h) => [h.status, h.changedAt]));
  return (
    <ol className="tracker" aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'current' : ''} aria-current={i === idx ? 'step' : undefined}>
          <span className="dot">{i < idx ? '✓' : i + 1}</span>
          <b>{STEP_LABEL[s]}</b>
          {at[s] && <small>{fmtDateTime(at[s]).split(', ').pop()}</small>}
        </li>
      ))}
    </ol>
  );
}
