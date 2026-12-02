const TZ = 'Asia/Karachi';

export const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

const dt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const tm = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });

export const fmtDateTime = (d) => dt.format(new Date(d));
export const fmtTime = (d) => tm.format(new Date(d)).toUpperCase();
export const isToday = (d) => dayKey.format(new Date(d)) === dayKey.format(new Date());

export const pickupText = (o) =>
  o.pickupType === 'asap' ? `ASAP, ready around ${fmtTime(o.pickupTime)}` : o.pickupLabel;

export const itemsSummary = (items, max = 3) => {
  const parts = items.map((i) => `${i.quantity}× ${i.name}`);
  return parts.length > max ? `${parts.slice(0, max).join(', ')} +${parts.length - max} more` : parts.join(', ');
};

export const ACTIVE_STATUSES = ['Pending', 'Accepted', 'Preparing', 'Ready for Pickup'];
export const isFinal = (s) => s === 'Completed' || s === 'Cancelled';

export const newKey = () =>
  (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);

export const todayPkt = () => dayKey.format(new Date()); // YYYY-MM-DD in Pakistan time
