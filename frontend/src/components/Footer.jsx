import { Link } from 'react-router-dom';
import Logo from './Logo';
import useAsync from '../hooks/useAsync';
import { menuService } from '../services';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const to12 = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
export const describeHours = (oh) => {
  const days = [...oh.days].sort();
  const label = days.length === 7 ? 'Every day' : days.length > 1 && days[days.length - 1] - days[0] === days.length - 1
    ? `${DAYS[days[0]]} – ${DAYS[days[days.length - 1]]}` : days.map((d) => DAYS[d]).join(', ');
  return `${label}, ${to12(oh.open)} – ${to12(oh.close)}`;
};

export default function Footer() {
  const { data } = useAsync(() => menuService.publicSettings(), []);
  const s = data?.settings;
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo />
            <p style={{ marginTop: 14, maxWidth: 340 }}>
              Order ahead from the university cafeteria and pick up when it is ready. No queues, no guesswork.
            </p>
          </div>
          <div>
            <h4>Cafeteria</h4>
            <ul>
              <li>{s?.cafeteriaName || 'Sukkur IBA University Cafeteria'}</li>
              <li>Sukkur, Sindh, Pakistan</li>
              {s && <li>{describeHours(s.operatingHours)}</li>}
            </ul>
          </div>
          <div>
            <h4>Quick links</h4>
            <ul>
              <li><Link to="/menu">Browse menu</Link></li>
              <li><Link to="/register">Create account</Link></li>
              <li><Link to="/login">Log in</Link></li>
            </ul>
          </div>
        </div>
        <small>© {new Date().getFullYear()} UniEats. A student-built ordering system. Not an official university website.</small>
      </div>
    </footer>
  );
}
