import { Link } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import FoodImage, { emojiFor } from '../components/FoodImage';
import { GridSkeleton, ErrorState } from '../components/States';
import { describeHours } from '../components/Footer';
import useAsync from '../hooks/useAsync';
import { menuService } from '../services';
import { useAuth } from '../context/AuthContext';

const STEPS = [
  ['Browse the menu', 'See what is available right now, with clear prices and photos, and filter by category.'],
  ['Choose a pickup time', 'Pick ASAP or a time slot that fits between your classes. Pay with cash at pickup.'],
  ['Track and collect', 'Follow your order from accepted to ready, then walk in and collect it. No queue.'],
];

export default function Home() {
  const { user } = useAuth();
  const featured = useAsync(() => menuService.foods({ featured: true, available: true, limit: 4 }), []);
  const popular = useAsync(() => menuService.popular(8), []);
  const cats = useAsync(() => menuService.categories(), []);
  const settings = useAsync(() => menuService.publicSettings(), []);
  const s = settings.data?.settings;
  const preview = (popular.data?.items || []).slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Sukkur IBA University Cafeteria</span>
            <h1>Skip the queue. <em>Order ahead</em>, pick up hot.</h1>
            <p className="lead">
              UniEats lets you order from the university cafeteria on your phone, choose when you will collect it,
              and follow your order until it is ready.
            </p>
            <div className="hero-cta">
              <Link to="/menu" className="btn btn-lg">Browse menu</Link>
              {!user && <Link to="/register" className="btn btn-lg btn-outline">Create account</Link>}
            </div>
            <div className="hero-points">
              <span><i /> Cash on pickup</span>
              <span><i /> Live order status</span>
              <span><i /> Choose your pickup slot</span>
            </div>
          </div>

          <aside className="hero-card" aria-label="Cafeteria today">
            <h3>
              Today at the cafeteria
              {s && <span className={`status-pill ${s.ordersEnabled ? 'status-open' : 'status-closed'}`}>{s.ordersEnabled ? 'Ordering open' : 'Ordering paused'}</span>}
            </h3>
            <div className="mini-order">
              {popular.loading && <div className="skeleton" style={{ height: 150 }} />}
              {preview.map((f) => (
                <div className="mini-row" key={f._id}>
                  <div className="ph" style={{ flex: 'none', width: 46, height: 46, borderRadius: 10, overflow: 'hidden' }}>
                    <FoodImage src={f.imageUrl} alt={f.name} category={f.category?.name} />
                  </div>
                  <div><strong>{f.name}</strong><small>Rs. {f.price.toLocaleString('en-PK')}</small></div>
                </div>
              ))}
            </div>
            {s && <p className="meta" style={{ margin: '14px 0 0' }}>{describeHours(s.operatingHours)}</p>}
            <div className="mini-track"><span>Accepted</span><b /><span>Ready</span></div>
          </aside>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div><span className="eyebrow">Fresh today</span><h2>Featured items</h2></div>
            <Link to="/menu" className="link">See full menu →</Link>
          </div>
          {featured.loading ? <GridSkeleton count={4} /> : featured.error ? <ErrorState message={featured.error} onRetry={featured.reload} /> :
            featured.data.items.length === 0 ? <p className="muted">Featured items will appear here once the cafeteria picks them.</p> :
              <div className="grid">{featured.data.items.map((f) => <FoodCard key={f._id} food={f} />)}</div>}
        </div>
      </section>

      <section className="section band">
        <div className="container">
          <div className="section-head"><div><span className="eyebrow">Find what you crave</span><h2>Browse by category</h2></div></div>
          {cats.loading ? <div className="skeleton" style={{ height: 110 }} /> : cats.error ? <ErrorState message={cats.error} onRetry={cats.reload} /> : (
            <div className="cat-grid">
              {cats.data.categories.map((c) => (
                <Link key={c._id} to={`/menu?category=${c._id}`} className="cat-tile">
                  <span className="emo" aria-hidden="true">{emojiFor(c.name)}</span>
                  <strong>{c.name}</strong>
                  <small>{c.description || 'Explore'}</small>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><div><span className="eyebrow">Simple and quick</span><h2>How it works</h2></div></div>
          <div className="steps">
            {STEPS.map(([t, d]) => <div className="step" key={t}><h3>{t}</h3><p>{d}</p></div>)}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <div><span className="eyebrow">Student favourites</span><h2>Popular cafeteria items</h2></div>
            <p>Ranked by what students actually order.</p>
          </div>
          {popular.loading ? <GridSkeleton count={4} /> : popular.error ? <ErrorState message={popular.error} onRetry={popular.reload} /> :
            popular.data.items.length === 0 ? <p className="muted">No items yet.</p> :
              <div className="grid">{popular.data.items.slice(0, 8).map((f) => <FoodCard key={f._id} food={f} />)}</div>}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta-band">
            <div><h2>Hungry between classes?</h2><p>Your next meal is a few taps away.</p></div>
            <Link to="/menu" className="btn btn-light btn-lg">Order now</Link>
          </div>
        </div>
      </section>
    </>
  );
}
