import { useCallback, useEffect, useRef, useState } from 'react';
import { Loading, ErrorState, EmptyState } from '../../components/States';
import { StatusBadge } from '../../components/OrderBits';
import usePolling from '../../hooks/usePolling';
import { staffService } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { fmtDateTime, fmtTime, money, pickupText, todayPkt } from '../../utils/format';

const COLS = [['Pending', 'New orders'], ['Accepted', 'Accepted'], ['Preparing', 'Preparing'], ['Ready for Pickup', 'Ready for pickup']];
const NEXT = {
  Pending: ['Accepted', 'Accept order'],
  Accepted: ['Preparing', 'Start preparing'],
  Preparing: ['Ready for Pickup', 'Mark ready'],
  'Ready for Pickup': ['Completed', 'Complete · cash received'],
};
const REASONS = ['Out of stock', 'Kitchen is too busy', 'Cafeteria is closing', 'Student did not collect'];

function OrderCard({ order, busy, onAdvance, onCancel }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const next = NEXT[order.status];
  const rejecting = order.status === 'Pending';
  return (
    <article className={`ocard ${order.status === 'Pending' ? 'new' : ''}`} data-testid="staff-order">
      <header>
        <strong>{order.orderNumber}</strong>
        <span className="meta">{fmtTime(order.createdAt)}</span>
      </header>
      <div className="who"><b>{order.student?.fullName}</b><span className="meta">{order.student?.studentId}</span></div>
      <ul className="olines">{order.items.map((i, k) => <li key={k}><b>{i.quantity}×</b> {i.name}</li>)}</ul>
      {order.notes && <div className="onote">📝 {order.notes}</div>}
      <div className="orow"><span className="meta">Pickup</span><b>{pickupText(order)}</b></div>
      <div className="orow"><span className="meta">Cash to collect</span><b>{money(order.total)}</b></div>

      {asking ? (
        <div className="reason">
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {REASONS.map((r) => <button key={r} type="button" className={`chip ${reason === r ? 'active' : ''}`} onClick={() => setReason(r)}>{r}</button>)}
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (shown to the student)" maxLength={200} aria-label="Reason" />
          <div className="actions">
            <button className="btn btn-sm" disabled={busy || !reason.trim()} onClick={() => onCancel(order, reason.trim())}>{rejecting ? 'Reject order' : 'Cancel order'}</button>
            <button className="btn btn-sm btn-ghost" onClick={() => setAsking(false)}>Back</button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <button className="btn btn-sm" disabled={busy} onClick={() => onAdvance(order, next[0])}>{busy ? 'Saving…' : next[1]}</button>
          <button className="btn btn-sm btn-ghost danger" disabled={busy} onClick={() => setAsking(true)}>{rejecting ? 'Reject' : 'Cancel'}</button>
        </div>
      )}
    </article>
  );
}

function ActiveBoard() {
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const knownPending = useRef(null);

  const load = useCallback(async (silent) => {
    try {
      const d = await staffService.orders({ active: true, limit: 100 });
      const pendingIds = d.items.filter((o) => o.status === 'Pending').map((o) => o._id);
      if (knownPending.current) {
        const fresh = d.items.filter((o) => o.status === 'Pending' && !knownPending.current.has(o._id));
        if (fresh.length) toast.info(fresh.length === 1 ? `New order ${fresh[0].orderNumber}` : `${fresh.length} new orders`);
      }
      knownPending.current = new Set(pendingIds);
      setOrders(d.items);
      setError('');
    } catch (err) {
      if (!silent) setError(parseError(err).message);
    }
  }, [toast]);

  useEffect(() => { load(false); }, [load]);
  usePolling(() => load(true), 10000);

  // tab title shows how many orders are waiting
  const pending = (orders || []).filter((o) => o.status === 'Pending').length;
  useEffect(() => {
    const base = document.title;
    document.title = pending ? `(${pending}) New orders | UniEats` : base;
    return () => { document.title = base; };
  }, [pending]);

  const act = async (order, status, note) => {
    setBusyId(order._id);
    try {
      await staffService.setStatus(order._id, status, note);
      toast.success(`${order.orderNumber}: ${status === 'Cancelled' ? 'cancelled' : status}`);
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusyId(null);
      load(true);
    }
  };

  if (!orders && !error) return <Loading label="Loading orders…" />;
  if (error && !orders) return <ErrorState message={error} onRetry={() => load(false)} />;

  return (
    <>
      <p className="meta" style={{ margin: '0 0 14px' }}>Updates automatically every 10 seconds. Orders are sorted by pickup time.</p>
      {orders.length === 0 ? <EmptyState icon="☕" title="No active orders">New orders will appear here as soon as students place them.</EmptyState> : (
        <div className="board">
          {COLS.map(([status, title]) => {
            const list = orders.filter((o) => o.status === status);
            return (
              <section key={status} className="col" aria-label={title}>
                <h3>{title} <span className="count">{list.length}</span></h3>
                {list.length === 0 ? <p className="meta col-empty">Nothing here</p> : list.map((o) => (
                  <OrderCard key={o._id} order={o} busy={busyId === o._id} onAdvance={act} onCancel={(ord, reason) => act(ord, 'Cancelled', reason)} />
                ))}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

function History() {
  const [filters, setFilters] = useState({ date: todayPkt(), status: '', search: '' });
  const [state, setState] = useState({ items: [], page: 1, pages: 1, loading: true, error: '' });
  const [more, setMore] = useState(false);

  const q = (page) => ({ page, limit: 20, active: false, ...(filters.date && { date: filters.date }), ...(filters.status && { status: filters.status }), ...(filters.search.trim() && { search: filters.search.trim() }) });
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    const t = setTimeout(() => {
      staffService.orders(q(1))
        .then((d) => live && setState({ items: d.items, page: 1, pages: d.pagination.pages, loading: false, error: '' }))
        .catch((err) => live && setState({ items: [], page: 1, pages: 1, loading: false, error: parseError(err).message }));
    }, 250);
    return () => { live = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadMore = async () => {
    setMore(true);
    try {
      const d = await staffService.orders(q(state.page + 1));
      setState((s) => ({ ...s, items: [...s.items, ...d.items], page: s.page + 1, pages: d.pagination.pages }));
    } catch (err) { setState((s) => ({ ...s, error: parseError(err).message })); } finally { setMore(false); }
  };

  const total = state.items.filter((o) => o.status === 'Completed').reduce((s, o) => s + o.total, 0);
  return (
    <>
      <div className="filters">
        <label>Date <input type="date" value={filters.date} max={todayPkt()} onChange={(e) => setFilters({ ...filters, date: e.target.value })} /></label>
        <label>Status
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">Completed &amp; cancelled</option><option>Completed</option><option>Cancelled</option>
          </select>
        </label>
        <label>Order number <input placeholder="e.g. 0007" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></label>
        {filters.date && <button className="btn btn-ghost btn-sm" onClick={() => setFilters({ ...filters, date: '' })}>All dates</button>}
      </div>
      {state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} /> : state.items.length === 0 ? <EmptyState icon="🧾" title="No orders found">Try another date or filter.</EmptyState> : (
        <>
          <p className="meta">{state.items.length} shown · completed value on this list: <b>{money(total)}</b></p>
          <div className="dtable">
            {state.items.map((o) => (
              <div className="drow" key={o._id}>
                <div><b>{o.orderNumber}</b><div className="meta">{fmtDateTime(o.createdAt)}</div></div>
                <div>{o.student?.fullName}<div className="meta">{o.student?.studentId}</div></div>
                <div className="meta">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</div>
                <div><b>{money(o.total)}</b></div>
                <div><StatusBadge status={o.status} /></div>
              </div>
            ))}
          </div>
          {state.page < state.pages && <button className="btn btn-outline" style={{ marginTop: 14 }} onClick={loadMore} disabled={more}>{more ? 'Loading…' : 'Load more'}</button>}
        </>
      )}
    </>
  );
}

export default function StaffOrders() {
  const [tab, setTab] = useState('active');
  const [summary, setSummary] = useState(null);
  const loadSummary = useCallback(() => staffService.summary().then(setSummary).catch(() => {}), []);
  useEffect(() => { loadSummary(); }, [loadSummary, tab]);
  usePolling(loadSummary, 30000);

  return (
    <>
      {summary && (
        <div className="stat-row">
          <div className="stat"><span>Waiting for you</span><b>{summary.pendingNow}</b></div>
          <div className="stat"><span>Completed today</span><b>{summary.todayCompleted}</b></div>
          <div className="stat"><span>Cash collected today</span><b>{money(summary.todayRevenue)}</b></div>
          <div className="stat"><span>Menu available / off</span><b>{summary.menu.available} / {summary.menu.unavailable}</b></div>
        </div>
      )}
      <div className="chips" style={{ margin: '18px 0' }}>
        <button className={`chip ${tab === 'active' ? 'active' : ''}`} onClick={() => setTab('active')}>Live orders</button>
        <button className={`chip ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>History</button>
      </div>
      {tab === 'active' ? <ActiveBoard /> : <History />}
    </>
  );
}
