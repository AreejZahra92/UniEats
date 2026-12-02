import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page"><div className="container">
      <div className="state">
        <span className="big" aria-hidden="true">🍽️</span>
        <h3>Page not found</h3>
        <p>The page you are looking for does not exist or has moved.</p>
        <Link to="/" className="btn">Back to home</Link>
      </div>
    </div></div>
  );
}
