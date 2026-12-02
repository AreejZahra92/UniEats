import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout() {
  const { user } = useAuth();
  const links = user.role === 'admin'
    ? [['/admin', 'Overview', true], ['/staff', 'Orders', true], ['/staff/menu', 'Menu', false], ['/admin/categories', 'Categories', false], ['/admin/users', 'Users', false], ['/admin/settings', 'Settings', false]]
    : [['/staff', 'Orders', true], ['/staff/menu', 'Menu', false]];
  return (
    <div className="dash">
      <div className="container dash-wrap">
        <div className="dash-head">
          <div><span className="eyebrow">{user.role === 'admin' ? 'Administrator' : 'Cafeteria staff'}</span><h1>Dashboard</h1></div>
          <nav className="dash-tabs" aria-label="Dashboard">
            {links.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className="dash-tab">{label}</NavLink>)}
          </nav>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
