import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loading, ErrorState } from '../components/States';
import FoodImage from '../components/FoodImage';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { orderService } from '../services';
import { parseError } from '../services/api';
import useAsync from '../hooks/useAsync';
import { money, newKey } from '../utils/format';

export default function Checkout() {
  const { cart, ready, refresh } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const keyRef = useRef(newKey()); // one key per checkout visit: a double-click can never create two orders
  const slots = useAsync(() => orderService.slots(), []);
  const [choice, setChoice] = useState(null); // { type: 'asap' } | { type: 'slot', time }
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const placed = useRef(false);

  const opts = slots.data;
  // Pre-select ASAP when available, and drop a selection that disappeared after a refresh.
  useEffect(() => {
    if (!opts) return;
    const valid = choice && (choice.type === 'asap' ? opts.asap : opts.slots.some((s) => s.time === choice.time && s.available));
    if (!valid) setChoice(opts.asap ? { type: 'asap' } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts]);

  const selectedLabel = useMemo(() => {
    if (!choice || !opts) return '';
    return choice.type === 'asap' ? opts.asap?.label : opts.slots.find((s) => s.time === choice.time)?.label;
  }, [choice, opts]);

  if (!ready) return <div className="page"><Loading label="Loading your cart…" /></div>;
  if (cart.items.length === 0 && !placed.current) return <Navigate to="/cart" replace />;

  const submit = async () => {
    if (!choice || busy) return;
    setBusy(true);
    setError('');
    try {
      const d = await orderService.create({
        pickupType: choice.type,
        ...(choice.type === 'slot' && { pickupTime: choice.time }),
        notes: notes.trim() || undefined,
        paymentMethod: 'cash_on_pickup',
        idempotencyKey: keyRef.current,
      });
      placed.current = true;
      await refresh();
      toast.success(`Order ${d.order.orderNumber} placed!`);
      navigate(`/orders/${d.order._id}`, { replace: true, state: { justPlaced: true } });
    } catch (err) {
      const p = parseError(err);
      setError(p.message);
      if (['SLOT_FULL', 'INVALID_SLOT', 'ASAP_UNAVAILABLE', 'ORDERING_CLOSED'].includes(p.code)) slots.reload();
      if (p.code === 'ITEMS_UNAVAILABLE') refresh();
    } finally {
      setBusy(false);
    }
  };

  const blockedItems = cart.hasUnavailable;

  return (
    <div className="page">
      <div className="container">
        <div className="page-head"><span className="eyebrow">Almost there</span><h1 style={{ fontSize: 'clamp(2rem,4vw,2.8rem)' }}>Checkout</h1></div>

        <div className="cart-layout">
          <div style={{ display: 'grid', gap: 22 }}>
            <section className="panel">
              <h3>1. Pickup time</h3>
              {slots.loading ? <Loading label="Checking pickup times…" /> : slots.error ? <ErrorState message={slots.error} onRetry={slots.reload} /> : (
                !opts.canOrder ? (
                  <div className="alert alert-info">
                    {opts.reason}
                    <div style={{ marginTop: 8 }}><button className="btn btn-sm btn-outline" onClick={slots.reload}>Check again</button></div>
                  </div>
                ) : (
                  <>
                    {opts.asap && (
                      <button type="button" className={`slot asap ${choice?.type === 'asap' ? 'on' : ''}`} onClick={() => setChoice({ type: 'asap' })} aria-pressed={choice?.type === 'asap'}>
                        <strong>⚡ ASAP</strong><span>{opts.asap.label.replace('ASAP ', '')}</span>
                      </button>
                    )}
                    {opts.slots.length > 0 && <p className="meta" style={{ margin: '16px 0 8px' }}>Or pick a time slot (Pakistan time):</p>}
                    <div className="slot-grid">
                      {opts.slots.map((s) => (
                        <button
                          key={s.time} type="button" disabled={!s.available}
                          className={`slot ${choice?.type === 'slot' && choice.time === s.time ? 'on' : ''}`}
                          onClick={() => setChoice({ type: 'slot', time: s.time })}
                          aria-pressed={choice?.type === 'slot' && choice.time === s.time}
                        >
                          <strong>{s.label}</strong>
                          <span>{!s.available ? 'Full' : s.remaining <= 3 ? `${s.remaining} left` : 'Available'}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )
              )}
            </section>

            <section className="panel">
              <h3>2. Notes <span className="meta" style={{ fontWeight: 400 }}>(optional)</span></h3>
              <div className="field">
                <textarea rows={3} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any special request? e.g. no onions, extra spicy" aria-label="Order notes" />
                <div className="hint">{notes.length}/300</div>
              </div>
            </section>

            <section className="panel">
              <h3>3. Payment</h3>
              <div className="pay-option">
                <span aria-hidden="true">💵</span>
                <div><strong>Cash on pickup</strong><div className="meta">Pay at the counter when you collect your order. Nothing is charged online.</div></div>
              </div>
            </section>
          </div>

          <aside className="panel" style={{ position: 'sticky', top: 90 }}>
            <h3>Your order</h3>
            <div className="mini-lines">
              {cart.items.map((i) => (
                <div key={i.foodItem} className="mini-line">
                  <div className="thumb"><FoodImage src={i.imageUrl} alt={i.name} /></div>
                  <div><strong>{i.quantity}× {i.name}</strong>{!i.isAvailable && <div className="err" style={{ color: 'var(--red)', fontSize: '.8rem' }}>No longer available</div>}</div>
                  <span>{money(i.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="sum-row total"><span>Total</span><span>{money(cart.total)}</span></div>
            <p className="meta">Pickup: <b>{selectedLabel || 'not chosen yet'}</b><br />Pay {money(cart.total)} in cash at pickup.</p>
            {blockedItems && <div className="alert alert-error" style={{ marginBottom: 12 }}>Some items are unavailable. <Link to="/cart" className="link">Update your cart</Link> to continue.</div>}
            {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
            <button className="btn btn-block btn-lg" onClick={submit} disabled={busy || !choice || blockedItems || !opts?.canOrder}>
              {busy ? 'Placing order…' : 'Place order'}
            </button>
            <p style={{ textAlign: 'center', marginTop: 10 }}><Link to="/cart" className="link">← Back to cart</Link></p>
          </aside>
        </div>
      </div>
    </div>
  );
}
