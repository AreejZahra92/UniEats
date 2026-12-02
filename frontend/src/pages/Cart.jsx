import { Link, useNavigate } from 'react-router-dom';
import FoodImage from '../components/FoodImage';
import { money } from '../components/FoodCard';
import { Loading, EmptyState } from '../components/States';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { cart, ready, busyId, setQty, remove, clear } = useCart();
  const navigate = useNavigate();

  if (!ready) return <div className="page"><Loading label="Loading your cart…" /></div>;

  return (
    <div className="page">
      <div className="container">
        <div className="page-head"><span className="eyebrow">Your order</span><h1 style={{ fontSize: 'clamp(2rem,4vw,2.8rem)' }}>Shopping cart</h1></div>
        {cart.items.length === 0 ? (
          <EmptyState icon="🛒" title="Your cart is empty" action={<Link to="/menu" className="btn">Browse menu</Link>}>
            Add something tasty from the menu to get started.
          </EmptyState>
        ) : (
          <div className="cart-layout">
            <div className="panel">
              {cart.items.map((i) => (
                <div className="cart-line" key={i.foodItem}>
                  <div className="thumb"><FoodImage src={i.imageUrl} alt={i.name} /></div>
                  <div>
                    <h3>{i.name}</h3>
                    <span className="meta">{money(i.unitPrice)} each</span>
                    {!i.isAvailable && <div className="alert alert-error" style={{ marginTop: 8, padding: '6px 10px' }}>No longer available. Please remove it to continue.</div>}
                    <div className="ctl">
                      <div className="qty">
                        <button onClick={() => setQty(i.foodItem, i.quantity - 1)} disabled={i.quantity <= 1 || busyId === i.foodItem} aria-label={`Decrease ${i.name}`}>−</button>
                        <span>{i.quantity}</span>
                        <button onClick={() => setQty(i.foodItem, i.quantity + 1)} disabled={i.quantity >= 20 || busyId === i.foodItem} aria-label={`Increase ${i.name}`}>+</button>
                      </div>
                      <button className="linkbtn" disabled={busyId === i.foodItem} onClick={() => remove(i.foodItem)}>Remove</button>
                    </div>
                  </div>
                  <div className="line-total">{money(i.lineTotal)}</div>
                </div>
              ))}
              <button className="linkbtn" style={{ marginTop: 12 }} disabled={busyId === 'all'} onClick={clear}>Clear cart</button>
            </div>

            <aside className="panel">
              <h3>Order summary</h3>
              <div className="sum-row"><span>Items ({cart.itemCount})</span><span>{money(cart.subtotal)}</span></div>
              <div className="sum-row total"><span>Total</span><span>{money(cart.total)}</span></div>
              <p className="meta">Payment: cash on pickup. The final price is confirmed from the menu when you place the order.</p>
              <button className="btn btn-block btn-lg" disabled={cart.hasUnavailable} onClick={() => navigate('/checkout')}>Checkout</button>
              {cart.hasUnavailable && <p className="meta" style={{ textAlign: 'center', marginTop: 10 }}>Remove unavailable items to continue.</p>}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
