import { Link } from 'react-router-dom';
import { Loading, ErrorState } from '../../components/States';
import useAsync from '../../hooks/useAsync';
import usePolling from '../../hooks/usePolling';
import { adminService } from '../../services';
import { money } from '../../utils/format';

const STATUSES = ['Pending', 'Accepted', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled'];
const dayLabel = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });

export default function AdminOverview() {
  const { data, loading, error, reload } = useAsync(() => adminService.stats(), []);
  usePolling(reload, 60000);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  const s = data;
  const maxOrders = Math.max(1, ...s.last7Days.map((d) => d.orders));
  const maxTop = Math.max(1, ...s.topItems.map((t) => t.quantity));

  return (
    <>
      <div className="stat-row">
        <div className="stat"><span>Orders today</span><b>{s.orders.today}</b></div>
        <div className="stat"><span>Cash collected today</span><b>{money(s.revenue.today)}</b></div>
        <div className="stat"><span>Total cash collected</span><b>{money(s.revenue.total)}</b></div>
        <div className="stat"><span>All orders</span><b>{s.orders.total}</b></div>
        <div className="stat"><span>Students (active)</span><b>{s.users.students} <small>({s.users.activeStudents})</small></b></div>
        <div className="stat"><span>Staff accounts</span><b>{s.users.staff}</b></div>
        <div className="stat"><span>Menu items (available)</span><b>{s.menu.total} <small>({s.menu.available})</small></b></div>
      </div>

      <div className="dash-grid">
        <section className="panel">
          <h3>Last 7 days</h3>
          {s.last7Days.length === 0 ? <p className="meta">No orders in the last 7 days.</p> : (
            <div className="bars" role="img" aria-label={`Orders per day: ${s.last7Days.map((d) => `${d.date} ${d.orders}`).join(', ')}`}>
              {s.last7Days.map((d) => (
                <div className="bar-col" key={d.date} title={`${d.date}: ${d.orders} orders, ${money(d.revenue)} collected`}>
                  <span className="bar-val">{d.orders}</span>
                  <div className="bar" style={{ height: `${Math.max(4, (d.orders / maxOrders) * 100)}%` }} />
                  <span className="bar-lbl">{dayLabel(d.date)}</span>
                </div>
              ))}
            </div>
          )}
          <p className="meta">Bars show orders placed per day.</p>
        </section>

        <section className="panel">
          <h3>Orders by status</h3>
          <div className="status-list">
            {STATUSES.map((st) => <div key={st} className="sum-row"><span>{st}</span><b>{s.orders.byStatus[st] || 0}</b></div>)}
          </div>
        </section>

        <section className="panel">
          <h3>Top 5 items</h3>
          {s.topItems.length === 0 ? <p className="meta">Top items appear after the first orders.</p> : s.topItems.map((t) => (
            <div key={t.name} className="top-item">
              <div className="sum-row" style={{ padding: '2px 0' }}><span>{t.name}</span><b>{t.quantity} sold</b></div>
              <div className="meter"><i style={{ width: `${(t.quantity / maxTop) * 100}%` }} /></div>
            </div>
          ))}
        </section>

        <section className="panel">
          <h3>Quick links</h3>
          <div style={{ display: 'grid', gap: 10 }}>
            <Link to="/staff" className="btn btn-outline">Live orders</Link>
            <Link to="/staff/menu" className="btn btn-outline">Manage menu</Link>
            <Link to="/admin/users" className="btn btn-outline">Manage users</Link>
            <Link to="/admin/settings" className="btn btn-outline">Cafeteria settings</Link>
          </div>
        </section>
      </div>
    </>
  );
}
