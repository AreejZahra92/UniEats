import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading, ErrorState, EmptyState } from '../components/States';
import { StatusBadge } from '../components/OrderBits';
import usePolling from '../hooks/usePolling';
import { orderService } from '../services';
import { parseError } from '../services/api';
import { fmtDateTime, itemsSummary, money, pickupText } from '../utils/format';

const TABS = [['all', 'All'], ['active', 'In progress'], ['done', 'Past orders']];
const paramsFor = (tab, page) => ({ page, limit: 10, ...(tab === 'active' && { active: true }), ...(tab === 'done' && { active: false }) });

export default function MyOrders() {
  const [tab, setTab] = useState('all');
  const [state, setState] = useState({ items: [], page: 1, pages: 1, loading: true, error: '' });
  const [more, setMore] = useState(false);

  const load = useCallback(async (t) => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const d = await orderService.mine(paramsFor(t, 1));
      setState({ items: d.items, page: 1, pages: d.pagination.pages, loading: false, error: '' });
    } catch (err) {
      setState({ items: [], page: 1, pages: 1, loading: false, error: parseError(err).message });
    }
  }, []);
  useEffect(() => { load(tab); }, [tab, load]);

  // silent refresh of page 1 so status changes show up without reloading
  usePolling(async () => {
    try {
      const d = await orderService.mine(paramsFor(tab, 1));
      setState((s) => (s.page === 1 ? { ...s, items: d.items, pages: d.pagination.pages } : s));
    } catch { /* ignore */ }
  }, 20000, !state.loading && state.page === 1);

  const loadMore = async () => {
    setMore(true);
    try {
      const d = await orderService.mine(paramsFor(tab, state.page + 1));
      setState((s) => ({ ...s, items: [...s.items, ...d.items], page: s.page + 1, pages: d.pagination.pages }));
    } catch (err) {
      setState((s) => ({ ...s, error: parseError(err).message }));
    } finally {
      setMore(false);
    }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 860 }}>
        <div className="page-head"><span className="eyebrow">Your history</span><h1 style={{ fontSize: 'clamp(2rem,4vw,2.8rem)' }}>My orders</h1></div>
        <div className="chips" style={{ marginBottom: 20 }} role="tablist">
          {TABS.map(([k, l]) => <button key={k} className={`chip ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>)}
        </div>

        {state.loading ? <Loading label="Loading your orders…" /> : state.error ? <ErrorState message={state.error} onRetry={() => load(tab)} /> :
          state.items.length === 0 ? (
            <EmptyState icon="🧾" title={tab === 'active' ? 'No orders in progress' : 'No orders yet'} action={<Link to="/menu" className="btn">Browse menu</Link>}>
              {tab === 'active' ? 'Orders you place will show up here until they are collected.' : 'Your orders will appear here after you place one.'}
            </EmptyState>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {state.items.map((o) => (
                <Link to={`/orders/${o._id}`} key={o._id} className="order-card">
                  <div className="oc-top"><strong>{o.orderNumber}</strong><StatusBadge status={o.status} /></div>
                  <p>{itemsSummary(o.items)}</p>
                  <div className="oc-bottom">
                    <span className="meta">{fmtDateTime(o.createdAt)} · Pickup: {pickupText(o)}</span>
                    <b>{money(o.total)}</b>
                  </div>
                </Link>
              ))}
              {state.page < state.pages && <button className="btn btn-outline" onClick={loadMore} disabled={more}>{more ? 'Loading…' : 'Load more'}</button>}
            </div>
          )}
      </div>
    </div>
  );
}
