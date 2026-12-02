import { useState } from 'react';
import { Loading, ErrorState, EmptyState } from '../../components/States';
import { ConfirmButton, Field, Modal, Toggle } from '../../components/UiBits';
import useAsync from '../../hooks/useAsync';
import { adminService } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';

function CategoryForm({ cat, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: cat?.name || '', description: cat?.description || '', sortOrder: cat?.sortOrder ?? 0 });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter a category name.';
    const so = Number(f.sortOrder);
    if (!Number.isInteger(so) || so < 0 || so > 999) er.sortOrder = 'Whole number from 0 to 999.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true); setFormError('');
    const body = { name: f.name.trim(), description: f.description.trim(), sortOrder: so };
    try { if (cat) await adminService.updateCategory(cat._id, body); else await adminService.createCategory(body); toast.success('Category saved.'); onDone(); }
    catch (err) { const p = parseError(err); setErrors(p.fields); setFormError(p.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={cat ? 'Edit category' : 'Add category'} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}
        <Field label="Name" error={errors.name} htmlFor="cn"><input id="cn" value={f.name} maxLength={50} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Description" htmlFor="cd"><input id="cd" value={f.description} maxLength={200} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Display order" error={errors.sortOrder} hint="Lower numbers appear first." htmlFor="cs"><input id="cs" type="number" min="0" max="999" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: e.target.value })} /></Field>
        <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
      </form>
    </Modal>
  );
}

export default function AdminCategories() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => adminService.categories(), []);
  const [modal, setModal] = useState(null); // 'new' | category
  const [busyId, setBusyId] = useState(null);

  const toggle = async (c, isActive) => {
    setBusyId(c._id);
    try { await adminService.updateCategory(c._id, { isActive }); toast.success(`${c.name} is now ${isActive ? 'visible' : 'hidden'} to students.`); reload(); }
    catch (err) { toast.error(parseError(err).message); } finally { setBusyId(null); }
  };
  const remove = async (c) => {
    try { await adminService.deleteCategory(c._id); toast.success('Category deleted.'); reload(); }
    catch (err) { toast.error(parseError(err).message); }
  };

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <div className="dash-bar"><p className="meta" style={{ margin: 0 }}>Hidden categories (and their items) are not shown to students.</p><button className="btn" onClick={() => setModal('new')}>+ Add category</button></div>
      {data.categories.length === 0 ? <EmptyState icon="🗂️" title="No categories yet" action={<button className="btn" onClick={() => setModal('new')}>Add a category</button>} /> : (
        <div className="dtable" style={{ marginTop: 14 }}>
          {data.categories.map((c) => (
            <div className="drow cat-row" key={c._id} data-testid="cat-row">
              <div><b>{c.name}</b><div className="meta">{c.description || 'No description'}</div></div>
              <div className="meta">Order {c.sortOrder}</div>
              <div className="mr-av"><Toggle checked={c.isActive} disabled={busyId === c._id} onChange={(v) => toggle(c, v)} label={`${c.name} visible`} /><span className="meta">{c.isActive ? 'Visible' : 'Hidden'}</span></div>
              <div className="mr-act"><button className="linkbtn" onClick={() => setModal(c)}>Edit</button><ConfirmButton label="Delete" onConfirm={() => remove(c)} /></div>
            </div>
          ))}
        </div>
      )}
      {modal && <CategoryForm cat={modal === 'new' ? null : modal} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} />}
    </>
  );
}
