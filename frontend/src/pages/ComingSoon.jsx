import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ComingSoon({ title }) {
  const { user } = useAuth();
  return (
    <div className="page"><div className="container">
      <div className="state">
        <span className="big" aria-hidden="true">🛠️</span>
        <h3>{title}</h3>
        <p>Signed in as {user?.fullName} ({user?.role}). This dashboard is built in a later phase of the project.</p>
        <Link to="/menu" className="btn btn-outline btn-sm">View menu</Link>
      </div>
    </div></div>
  );
}
