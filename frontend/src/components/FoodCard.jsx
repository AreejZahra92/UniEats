import { Link, useLocation, useNavigate } from 'react-router-dom';
import FoodImage from './FoodImage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

export default function FoodCard({ food }) {
  const { user, isStudent } = useAuth();
  const { add, busyId } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const off = !food.isAvailable;

  const onAdd = () => {
    if (!user) return navigate('/login', { state: { from: location.pathname + location.search, notice: 'Please log in to add items to your cart.' } });
    if (isStudent) add(food, 1);
  };

  return (
    <article className={`food-card ${off ? 'is-off' : ''}`}>
      <Link to={`/menu/${food._id}`} className="food-media" aria-label={`View ${food.name}`}>
        <FoodImage src={food.imageUrl} alt={food.name} category={food.category?.name} />
        {off ? <span className="tag off">Unavailable</span> : food.isFeatured ? <span className="tag">Featured</span> : null}
      </Link>
      <div className="food-body">
        <span className="meta">{food.category?.name}</span>
        <h3><Link to={`/menu/${food._id}`}>{food.name}</Link></h3>
        <p>{food.description || 'Freshly prepared at the university cafeteria.'}</p>
        <div className="food-foot">
          <span className="price">{money(food.price)}</span>
          {isStudent || !user ? (
            <button className="btn btn-sm" disabled={off || busyId === food._id} onClick={onAdd}>
              {off ? 'Unavailable' : busyId === food._id ? 'Adding…' : 'Add'}
            </button>
          ) : (
            <Link className="btn btn-sm btn-outline" to={`/menu/${food._id}`}>View</Link>
          )}
        </div>
      </div>
    </article>
  );
}
