import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import FoodImage from '../components/FoodImage';
import { money } from '../components/FoodCard';
import { Loading, ErrorState } from '../components/States';
import useAsync from '../hooks/useAsync';
import { menuService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function FoodDetail() {
  const { id } = useParams();
  const { user, isStudent } = useAuth();
  const { add, busyId } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [qty, setQty] = useState(1);
  const { data, loading, error, reload } = useAsync(() => menuService.food(id), [id]);

  if (loading) return <div className="page"><Loading /></div>;
  if (error) {
    return (
      <div className="page"><div className="container">
        <ErrorState message={error} onRetry={reload} />
        <p style={{ textAlign: 'center' }}><Link to="/menu" className="link">← Back to menu</Link></p>
      </div></div>
    );
  }
  const food = data.item;
  const off = !food.isAvailable;

  const onAdd = async () => {
    if (!user) return navigate('/login', { state: { from: location.pathname, notice: 'Please log in to add items to your cart.' } });
    const ok = await add(food, qty);
    if (ok) setQty(1);
  };

  return (
    <div className="page">
      <div className="container">
        <div className="breadcrumb"><Link to="/menu">Menu</Link> / {food.category?.name} / {food.name}</div>
        <div className="detail">
          <div className={`food-media ${off ? 'is-off' : ''}`} style={off ? { filter: 'grayscale(1)', opacity: 0.7 } : undefined}>
            <FoodImage src={food.imageUrl} alt={food.name} category={food.category?.name} />
          </div>
          <div>
            <span className="eyebrow">{food.category?.name}</span>
            <h1>{food.name}</h1>
            <div className="price">{money(food.price)}</div>
            <div className="facts">
              <span className="fact">⏱ About {food.prepTimeMinutes} min</span>
              <span className="fact" style={off ? { background: '#fdeceb', color: '#8f2a1f' } : { background: '#e5f4ea', color: '#2f7d4f' }}>
                {off ? 'Currently unavailable' : 'Available now'}
              </span>
              {food.isFeatured && <span className="fact">★ Featured</span>}
            </div>
            <p className="muted" style={{ fontSize: '1.05rem' }}>{food.description || 'Freshly prepared at the university cafeteria.'}</p>

            {user && !isStudent ? (
              <div className="alert alert-info">Staff and admin accounts cannot place orders. Manage this item from your dashboard.</div>
            ) : (
              <div className="buy-row">
                <div className="qty" aria-label="Quantity">
                  <button onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1 || off} aria-label="Decrease quantity">−</button>
                  <span>{qty}</span>
                  <button onClick={() => setQty(Math.min(20, qty + 1))} disabled={qty >= 20 || off} aria-label="Increase quantity">+</button>
                </div>
                <button className="btn btn-lg" disabled={off || busyId === food._id} onClick={onAdd}>
                  {off ? 'Unavailable' : busyId === food._id ? 'Adding…' : `Add to cart · ${money(food.price * qty)}`}
                </button>
              </div>
            )}
            <p style={{ marginTop: 22 }}><Link to="/menu" className="link">← Back to menu</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
