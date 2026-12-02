import { useState } from 'react';
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', email: '', studentId: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/menu" replace />;
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (form.fullName.trim().length < 2) e.fullName = 'Enter your full name.';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (!/^[A-Za-z0-9\-/]{4,20}$/.test(form.studentId.trim())) e.studentId = 'Use 4–20 letters, numbers, - or /. Example: 023-24-0232';
    if (form.password.length < 8) e.password = 'At least 8 characters.';
    else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) e.password = 'Include at least one letter and one number.';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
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
      const u = await register({
        fullName: form.fullName.trim(), email: form.email.trim(), studentId: form.studentId.trim(), password: form.password,
      });
      toast.success(`Welcome to UniEats, ${u.fullName.split(' ')[0]}!`);
      navigate('/menu', { replace: true });
    } catch (err) {
      const p = parseError(err);
      setErrors(p.fields);
      setFormError(p.message);
    } finally {
      setBusy(false);
    }
  };

  const field = (name, label, props = {}, hint) => (
    <div className={`field ${errors[name] ? 'has-error' : ''}`}>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} value={form[name]} onChange={onChange} {...props} />
      {errors[name] ? <div className="err">{errors[name]}</div> : hint && <div className="hint">{hint}</div>}
    </div>
  );

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <h2>Your cafeteria, one tap away.</h2>
        <p>Create a free account and place your first order in under a minute.</p>
        <ul><li>One account for every order</li><li>Order history in one place</li><li>Skip the queue at lunch</li></ul>
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <h2>Create your account</h2>
          <p className="muted">Already registered? <Link to="/login" state={location.state} className="link">Log in</Link></p>
          {formError && <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{formError}</div>}
          <form className="form" onSubmit={onSubmit} noValidate>
            {field('fullName', 'Full name', { autoComplete: 'name', placeholder: 'Your full name' })}
            {field('email', 'Email', { type: 'email', autoComplete: 'email', placeholder: 'you@example.com' })}
            {field('studentId', 'Student ID', { placeholder: '023-24-0232', autoComplete: 'off' })}
            <div className="row-2">
              {field('password', 'Password', { type: 'password', autoComplete: 'new-password' }, 'Min 8 characters, letters and numbers.')}
              {field('confirm', 'Confirm password', { type: 'password', autoComplete: 'new-password' })}
            </div>
            <button className="btn btn-block btn-lg" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
