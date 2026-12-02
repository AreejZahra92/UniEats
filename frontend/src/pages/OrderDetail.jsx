import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Loading, ErrorState } from '../components/States';
import { StatusBadge, OrderTracker } from '../components/OrderBits';
import useAsync from '../hooks/useAsync';
import usePolling from '../hooks/usePolling';
import { orderService } from '../services';
import { parseError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { fmtDateTime, isFinal, money, pickupText } from '../utils/format';

const READY_MSG = {
  Pending: 'Waiting for the cafeteria to accept your order.',
  Accepted: 'Your order was accepted and will be prepared soon.',
  Preparing: 'Your food is being prepared.',
  'Ready for Pickup': 'Your order is ready. Go to the counter and show your order number.',
  Completed: 'Order completed. Enjoy your meal!',
};

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => orderService.get(id), [id]);
  const [order, setOrder] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(null);

  const current = live || data?.order;
  // refresh quietly every 15 s while the order is still in progress
  usePolling(async () => {
    try { setLive((await orderService.get(id)).order); } catch { /* keep showing the last known state */ }
  }, 15000, Boolean(current) && !isFinal(current.status));

  if (loading) return <div className="page"><Loading label="Loading your order…" /></div>;
  if (error) return <div className="page"><div className="container"><ErrorState message={error} onRetry={reload} /><p style={{ textAlign: 'center' }}><Link to="/orders" className="link">← My orders</Link></p></div></div>;
  const o = order || current;

  const cancel = async () => {
    setBusy(true);
    try {
      const d = await orderService.cancel(o._id);
      setOrder(null);
      setLive({ ...o, ...d.order, student: o.student });
      toast.success('Your order was cancelled.');
    } catch (err) {
      toast.error(parseError(err).message);
      try { setLive((await orderService.get(id)).order); } catch { /* ignore */ }
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 860 }}>
        <div className="breadcrumb"><Link to="/orders">My orders</Link> / {o.orderNumber}</div>

        {location.state?.justPlaced && o.status === 'Pending' && (
          <div className="alert alert-success" style={{ marginBottom: 18 }}>
            <strong>Order placed successfully!</strong> The cafeteria has been notified. This page updates automatically.
          </div>
        )}

        <div className="order-head">
          <div>
            <span className="eyebrow">Order number</span>
            <h1 className="order-no">{o.orderNumber}</h1>
            <span className="meta">Placed {fmtDateTime(o.createdAt)}</span>
          </div>
          <StatusBadge status={o.status} />
        </div>

        {o.status === 'Cancelled' ? (
          <div className="alert alert-error" style={{ margin: '18px 0' }}>
            <strong>This order was cancelled.</strong>{o.cancelReason ? ` Reason: ${o.cancelReason}.` : ''}
          </div>
        ) : (
          <div className={`panel status-panel ${o.status === 'Ready for Pickup' ? 'ready' : ''}`}>
            <OrderTracker status={o.status} history={o.statusHistory} />
            <p className="status-msg">{READY_MSG[o.status]}</p>
          </div>
        )}

        <div className="cart-layout" style={{ marginTop: 22 }}>
          <section className="panel">
            <h3>Items</h3>
            {o.items.map((i, k) => (
              <div className="sum-row" key={k}><span>{i.quantity}× {i.name} <span className="meta">({money(i.unitPrice)} each)</span></span><span>{money(i.lineTotal)}</span></div>
            ))}
            <div className="sum-row total"><span>Total</span><span>{money(o.total)}</span></div>
            {o.notes && <p className="meta" style={{ marginTop: 10 }}>Your note: “{o.notes}”</p>}
          </section>

          <aside className="panel">
            <h3>Pickup &amp; payment</h3>
            <div className="sum-row"><span className="muted">Pickup</span><b style={{ textAlign: 'right' }}>{pickupText(o)}</b></div>
            <div className="sum-row"><span className="muted">Payment</span><b>Cash on pickup</b></div>
            <div className="sum-row"><span className="muted">Payment status</span>
              <b>{o.paymentStatus === 'paid' ? 'Paid' : o.paymentStatus === 'void' ? 'Cancelled' : 'To pay at pickup'}</b></div>

            {o.status === 'Pending' && (
              confirming ? (
                <div className="alert alert-info" style={{ marginTop: 14 }}>
                  Cancel this order?
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button className="btn btn-sm" disabled={busy} onClick={cancel}>{busy ? 'Cancelling…' : 'Yes, cancel'}</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setConfirming(false)}>Keep order</button>
                  </div>
                </div>
              ) : (
                <button className="btn btn-outline btn-block" style={{ marginTop: 14 }} onClick={() => setConfirming(true)}>Cancel order</button>
              )
            )}
            {['Accepted', 'Preparing'].includes(o.status) && <p className="meta" style={{ marginTop: 12 }}>Already being handled, so it can no longer be cancelled here. Please speak to the cafeteria if you need to change something.</p>}
          </aside>
        </div>

        <section className="panel" style={{ marginTop: 22 }}>
          <h3>History</h3>
          <ul className="timeline">
            {[...o.statusHistory].reverse().map((h, i) => (
              <li key={i}><b>{h.status}</b> <span className="meta">{fmtDateTime(h.changedAt)}</span>{h.note && h.status === 'Cancelled' ? <div className="meta">{h.note}</div> : null}</li>
            ))}
          </ul>
        </section>
        <p style={{ marginTop: 22 }}><Link to="/menu" className="btn btn-outline">Order something else</Link></p>
      </div>
    </div>
  );
}
