import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import { CartIcon, MenuIcon } from './Icons';
import { useAuth, homePathFor } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

export default function Navbar() {
  const { user, isStudent, logout } = useAuth();
  const { cart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const onLogout = async () => {
    close();
    await logout();
    toast.success('You have been logged out.');
    navigate('/');
  };

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Logo />
        <nav className={`nav-links ${open ? 'open' : ''}`} aria-label="Main">
          <NavLink to="/" end className="navlink" onClick={close}>Home</NavLink>
          <NavLink to="/menu" className="navlink" onClick={close}>Menu</NavLink>
          {isStudent && <NavLink to="/orders" className="navlink" onClick={close}>My Orders</NavLink>}
          {user && !isStudent && <NavLink to={homePathFor(user.role)} className="navlink" onClick={close}>Dashboard</NavLink>}
        </nav>
        <div className="nav-actions">
          {isStudent && (
            <Link to="/cart" className="cart-link" aria-label={`Cart, ${cart.itemCount} items`}>
              <CartIcon /> {cart.itemCount > 0 && <span className="badge">{cart.itemCount}</span>}
            </Link>
          )}
          {user ? (
            <>
              <Link to="/profile" className="user-chip" onClick={close}>
                <span className="avatar">{user.fullName.charAt(0).toUpperCase()}</span>
                <span className="user-name">{user.fullName.split(' ')[0]}</span>
              </Link>
              <button className="btn btn-ghost btn-sm" onClick={onLogout}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">Log in</Link>
              <Link to="/register" className="btn btn-sm">Sign up</Link>
            </>
          )}
          <button className="menu-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <MenuIcon open={open} />
          </button>
        </div>
      </div>
    </header>
  );
}
