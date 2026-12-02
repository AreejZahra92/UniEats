import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import { GridSkeleton, ErrorState, EmptyState } from '../components/States';
import { SearchIcon } from '../components/Icons';
import useAsync from '../hooks/useAsync';
import useDebounce from '../hooks/useDebounce';
import { menuService } from '../services';

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const [text, setText] = useState(params.get('q') || '');
  const q = useDebounce(text.trim(), 350);

  // keep the URL in sync so filters survive refresh and can be shared
  useEffect(() => {
    const next = new URLSearchParams(params);
    q ? next.set('q', q) : next.delete('q');
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const cats = useAsync(() => menuService.categories(), []);
  const foods = useAsync(
    () => menuService.foods({ ...(q && { search: q }), ...(category && { category }), limit: 100 }),
    [q, category]
  );

  const pick = (id) => {
    const next = new URLSearchParams(params);
    id ? next.set('category', id) : next.delete('category');
    setParams(next);
  };
  const clear = () => { setText(''); setParams({}); };
  const items = foods.data?.items || [];
  const active = cats.data?.categories.find((c) => c._id === category);

  return (
    <div className="page">
      <div className="container">
        <div className="page-head">
          <span className="eyebrow">Cafeteria menu</span>
          <h1 style={{ fontSize: 'clamp(2rem,4vw,2.8rem)' }}>{active ? active.name : 'What would you like today?'}</h1>
        </div>

        <div className="toolbar">
          <div className="search">
            <SearchIcon />
            <input type="search" placeholder="Search food…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search food" />
          </div>
          <div className="chips" role="tablist" aria-label="Categories">
            <button className={`chip ${!category ? 'active' : ''}`} onClick={() => pick('')}>All</button>
            {(cats.data?.categories || []).map((c) => (
              <button key={c._id} className={`chip ${category === c._id ? 'active' : ''}`} onClick={() => pick(c._id)}>{c.name}</button>
            ))}
          </div>
        </div>

        {foods.loading ? <GridSkeleton /> : foods.error ? <ErrorState message={foods.error} onRetry={foods.reload} /> :
          items.length === 0 ? (
            <EmptyState icon="🔍" title="No food found" action={(q || category) && <button className="btn btn-outline btn-sm" onClick={clear}>Clear filters</button>}>
              {q || category ? 'Try a different search or category.' : 'The menu is empty right now. Please check back soon.'}
            </EmptyState>
          ) : (
            <>
              <p className="muted" style={{ marginBottom: 16 }}>{items.length} item{items.length === 1 ? '' : 's'}</p>
              <div className="grid">{items.map((f) => <FoodCard key={f._id} food={f} />)}</div>
            </>
          )}
      </div>
    </div>
  );
}
