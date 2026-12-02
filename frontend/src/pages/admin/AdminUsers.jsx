import { useCallback, useEffect, useState } from 'react';
import { Loading, ErrorState, EmptyState } from '../../components/States';
import { ConfirmButton, Field, Modal } from '../../components/UiBits';
import { adminService } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { fmtDateTime } from '../../utils/format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const pwOk = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);

function StaffForm({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ fullName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.fullName.trim().length < 2) er.fullName = 'Enter the full name.';
    if (!EMAIL_RE.test(f.email.trim())) er.email = 'Enter a valid email.';
    if (!pwOk(f.password)) er.password = 'At least 8 characters with a letter and a number.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true); setFormError('');
    try { await adminService.createStaff({ fullName: f.fullName.trim(), email: f.email.trim(), password: f.password }); toast.success('Staff account created.'); onDone(); }
    catch (err) { const p = parseError(err); setErrors(p.fields); setFormError(p.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Add staff account" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}
        <Field label="Full name" error={errors.fullName} htmlFor="sn"><input id="sn" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        <Field label="Email" error={errors.email} htmlFor="se"><input id="se" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Temporary password" error={errors.password} hint="Share it with the staff member; they can change it from their profile." htmlFor="sp"><input id="sp" type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button></div>
      </form>
    </Modal>
  );
}

function ResetForm({ user, onClose }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!pwOk(pw)) return setErr('At least 8 characters with a letter and a number.');
    setBusy(true);
    try { await adminService.resetPassword(user._id, pw); toast.success('Password reset. The user must log in again.'); onClose(); }
    catch (er) { setErr(parseError(er).message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Reset password: ${user.fullName}`} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="New temporary password" error={err} htmlFor="rp"><input id="rp" type="text" autoComplete="off" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} /></Field>
        <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button></div>
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  const toast = useToast();
  const [role, setRole] = useState('student');
  const [search, setSearch] = useState('');
  const [state, setState] = useState({ items: [], page: 1, pages: 1, total: 0, loading: true, error: '' });
  const [more, setMore] = useState(false);
  const [modal, setModal] = useState(null); // 'staff' | { reset: user }
  const [busyId, setBusyId] = useState(null);

  const q = useCallback((page) => ({ role, page, limit: 20, ...(search.trim() && { search: search.trim() }) }), [role, search]);
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    return adminService.users(q(1))
      .then((d) => setState({ items: d.items, page: 1, pages: d.pagination.pages, total: d.pagination.total, loading: false, error: '' }))
      .catch((err) => setState({ items: [], page: 1, pages: 1, total: 0, loading: false, error: parseError(err).message }));
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const loadMore = async () => {
    setMore(true);
    try { const d = await adminService.users(q(state.page + 1)); setState((s) => ({ ...s, items: [...s.items, ...d.items], page: s.page + 1, pages: d.pagination.pages })); }
    catch (err) { toast.error(parseError(err).message); } finally { setMore(false); }
  };

  const setStatus = async (u, status) => {
    setBusyId(u._id);
    try { await adminService.updateUser(u._id, { status }); toast.success(`${u.fullName} ${status === 'suspended' ? 'suspended' : 'reactivated'}.`); load(); }
    catch (err) { toast.error(parseError(err).message); } finally { setBusyId(null); }
  };
  const remove = async (u) => {
    try { await adminService.deleteUser(u._id); toast.success('User deleted.'); load(); }
    catch (err) { toast.error(parseError(err).message); }
  };

  return (
    <>
      <div className="dash-bar">
        <div className="chips">
          <button className={`chip ${role === 'student' ? 'active' : ''}`} onClick={() => setRole('student')}>Students</button>
          <button className={`chip ${role === 'staff' ? 'active' : ''}`} onClick={() => setRole('staff')}>Staff</button>
        </div>
        <input className="dash-search" type="search" placeholder="Search name, email or Student ID…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
        <button className="btn" onClick={() => setModal('staff')}>+ Add staff</button>
      </div>

      {state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={load} /> : state.items.length === 0 ? (
        <EmptyState icon="👥" title={`No ${role === 'student' ? 'students' : 'staff'} found`}>{search ? 'Try a different search.' : role === 'staff' ? 'Add the first staff account.' : 'Students appear here after they register.'}</EmptyState>
      ) : (
        <>
          <p className="meta">{state.total} {role === 'student' ? 'students' : 'staff accounts'}</p>
          <div className="dtable">
            {state.items.map((u) => (
              <div className="drow user-row" key={u._id} data-testid="user-row">
                <div><b>{u.fullName}</b><div className="meta">{u.email}</div></div>
                <div className="meta">{u.role === 'student' ? `ID ${u.studentId}` : 'Staff'}<br />Joined {fmtDateTime(u.createdAt).split(',')[0]}</div>
                <div><span className={`status-badge ${u.status === 'active' ? 's-ready' : 's-cancelled'}`}>{u.status === 'active' ? 'Active' : 'Suspended'}</span></div>
                <div className="mr-act">
                  {u.status === 'active'
                    ? <ConfirmButton label="Suspend" confirmLabel="Yes, suspend" onConfirm={() => setStatus(u, 'suspended')} disabled={busyId === u._id} />
                    : <button className="linkbtn" disabled={busyId === u._id} onClick={() => setStatus(u, 'active')}>Reactivate</button>}
                  <button className="linkbtn" onClick={() => setModal({ reset: u })}>Reset password</button>
                  <ConfirmButton label="Delete" onConfirm={() => remove(u)} />
                </div>
              </div>
            ))}
          </div>
          {state.page < state.pages && <button className="btn btn-outline" style={{ marginTop: 14 }} onClick={loadMore} disabled={more}>{more ? 'Loading…' : 'Load more'}</button>}
        </>
      )}
      {modal === 'staff' && <StaffForm onClose={() => setModal(null)} onDone={() => { setModal(null); setRole('staff'); load(); }} />}
      {modal?.reset && <ResetForm user={modal.reset} onClose={() => setModal(null)} />}
    </>
  );
}
