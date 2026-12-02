import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services';
import { parseError, tokenStore } from '../services/api';

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const isStudent = user.role === 'student';

  const [info, setInfo] = useState({ fullName: user.fullName, studentId: user.studentId || '' });
  const [infoErr, setInfoErr] = useState({});
  const [infoBusy, setInfoBusy] = useState(false);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwErr, setPwErr] = useState({});
  const [pwBusy, setPwBusy] = useState(false);

  const saveInfo = async (e) => {
    e.preventDefault();
    const errs = {};
    if (info.fullName.trim().length < 2) errs.fullName = 'Enter your full name.';
    if (isStudent && !/^[A-Za-z0-9\-/]{4,20}$/.test(info.studentId.trim())) errs.studentId = 'Use 4–20 letters, numbers, - or /.';
    setInfoErr(errs);
    if (Object.keys(errs).length) return;
    setInfoBusy(true);
    try {
      const body = { fullName: info.fullName.trim() };
      if (isStudent) body.studentId = info.studentId.trim();
      const d = await authService.updateProfile(body);
      setUser(d.user);
      toast.success('Profile updated.');
    } catch (err) {
      const p = parseError(err);
      setInfoErr(Object.keys(p.fields).length ? p.fields : { form: p.message });
    } finally {
      setInfoBusy(false);
    }
  };

  const savePw = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pw.currentPassword) errs.currentPassword = 'Enter your current password.';
    if (pw.newPassword.length < 8 || !/[A-Za-z]/.test(pw.newPassword) || !/[0-9]/.test(pw.newPassword)) errs.newPassword = 'At least 8 characters with a letter and a number.';
    if (pw.confirm !== pw.newPassword) errs.confirm = 'Passwords do not match.';
    setPwErr(errs);
    if (Object.keys(errs).length) return;
    setPwBusy(true);
    try {
      const d = await authService.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      tokenStore.set(d.token); // other devices are logged out; keep this one signed in
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed. Other devices were logged out.');
    } catch (err) {
      const p = parseError(err);
      setPwErr(Object.keys(p.fields).length ? p.fields : { form: p.message });
    } finally {
      setPwBusy(false);
    }
  };

  const f = (obj, set, errs, name, label, props = {}) => (
    <div className={`field ${errs[name] ? 'has-error' : ''}`}>
      <label htmlFor={name}>{label}</label>
      <input id={name} value={obj[name]} onChange={(e) => set({ ...obj, [name]: e.target.value })} {...props} />
      {errs[name] && <div className="err">{errs[name]}</div>}
    </div>
  );

  return (
    <div className="page">
      <div className="container">
        <div className="page-head"><span className="eyebrow">Account</span><h1 style={{ fontSize: 'clamp(2rem,4vw,2.8rem)' }}>My profile</h1></div>
        <div className="profile-grid">
          <form className="panel form" onSubmit={saveInfo} noValidate>
            <h3>Personal details</h3>
            {infoErr.form && <div className="alert alert-error">{infoErr.form}</div>}
            {f(info, setInfo, infoErr, 'fullName', 'Full name', { autoComplete: 'name' })}
            <div className="field"><label>Email</label><input value={user.email} disabled /><div className="hint">Email cannot be changed here.</div></div>
            {isStudent && f(info, setInfo, infoErr, 'studentId', 'Student ID', { autoComplete: 'off' })}
            <button className="btn" disabled={infoBusy}>{infoBusy ? 'Saving…' : 'Save changes'}</button>
          </form>

          <form className="panel form" onSubmit={savePw} noValidate>
            <h3>Change password</h3>
            {pwErr.form && <div className="alert alert-error">{pwErr.form}</div>}
            {f(pw, setPw, pwErr, 'currentPassword', 'Current password', { type: 'password', autoComplete: 'current-password' })}
            {f(pw, setPw, pwErr, 'newPassword', 'New password', { type: 'password', autoComplete: 'new-password' })}
            {f(pw, setPw, pwErr, 'confirm', 'Confirm new password', { type: 'password', autoComplete: 'new-password' })}
            <button className="btn" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update password'}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
