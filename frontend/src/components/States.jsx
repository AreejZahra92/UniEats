export const Loading = ({ label = 'Loading…' }) => (
  <div className="state"><div className="spinner" /><p>{label}</p></div>
);

export const GridSkeleton = ({ count = 8 }) => (
  <div className="grid" aria-busy="true" aria-label="Loading">
    {Array.from({ length: count }).map((_, i) => <div key={i} className="skeleton sk-card" />)}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="state">
    <span className="big" aria-hidden="true">⚠️</span>
    <h3>Something went wrong</h3>
    <p>{message}</p>
    {onRetry && <button className="btn btn-outline btn-sm" onClick={onRetry}>Try again</button>}
  </div>
);

export const EmptyState = ({ icon = '🍽️', title, children, action }) => (
  <div className="state">
    <span className="big" aria-hidden="true">{icon}</span>
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>
);
