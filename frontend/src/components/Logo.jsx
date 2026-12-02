import { Link } from 'react-router-dom';

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="UniEats home">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#B5382A" />
        <path d="M19 17v20a13 13 0 0 0 26 0V17" fill="none" stroke="#FFF6EA" strokeWidth="7" strokeLinecap="round" />
        <circle cx="46" cy="14" r="4" fill="#F2A33A" />
      </svg>
      <span>Uni<b>Eats</b></span>
    </Link>
  );
}
