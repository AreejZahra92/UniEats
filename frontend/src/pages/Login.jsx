import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, homePathFor } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from && user.role === 'student' ? from : homePathFor(user.role)} replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (!form.password) e.password = 'Enter your password.';
    return e;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${u.fullName.split(' ')[0]}!`);
      navigate(from && u.role === 'student' ? from : homePathFor(u.role), { replace: true });
    } catch (err) {
      setFormError(parseError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <h2>Good food, no waiting in line.</h2>
        <p>Log in to order from the cafeteria and track your food in real time.</p>
        <ul><li>Order from your phone or laptop</li><li>Pick the time that suits your schedule</li><li>Pay with cash when you collect</li></ul>
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <h2>Log in</h2>
          <p className="muted">New here? <Link to="/register" className="link">Create an account</Link></p>
          {location.state?.notice && !formError && <div className="alert alert-info" style={{ marginBottom: 16 }}>{location.state.notice}</div>}
          {formError && <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{formError}</div>}
          <form className="form" onSubmit={onSubmit} noValidate>
            <div className={`field ${errors.email ? 'has-error' : ''}`}>
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} placeholder="you@example.com" />
              {errors.email && <div className="err">{errors.email}</div>}
            </div>
            <div className={`field ${errors.password ? 'has-error' : ''}`}>
              <label htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={onChange} />
              {errors.password && <div className="err">{errors.password}</div>}
            </div>
            <button className="btn btn-block btn-lg" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
