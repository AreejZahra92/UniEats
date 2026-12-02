import { useEffect, useMemo, useRef, useState } from 'react';
import { Loading, ErrorState, EmptyState } from '../../components/States';
import FoodImage from '../../components/FoodImage';
import { ConfirmButton, Field, Modal, Toggle } from '../../components/UiBits';
import useAsync from '../../hooks/useAsync';
import { adminService, staffService } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { money } from '../../utils/format';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const blank = { name: '', description: '', price: '', category: '', prepTimeMinutes: 10, isFeatured: false, isAvailable: true, imageUrl: '', imagePublicId: '' };

function FoodForm({ food, categories, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(food);
  const [f, setF] = useState(editing ? { ...blank, ...food, category: food.category?._id || food.category, price: String(food.price) } : { ...blank, category: categories[0]?._id || '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fresh = useRef(''); // Cloudinary ID uploaded in this form but not yet saved
  const saved = useRef(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // closing without saving must not leave an orphan image in Cloudinary
  const discardFresh = () => { if (fresh.current) { staffService.removeUploadedImage(fresh.current).catch(() => {}); fresh.current = ''; } };
  useEffect(() => () => { if (!saved.current) discardFresh(); }, []);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) return setErrors((x) => ({ ...x, image: 'Choose a JPG, PNG or WebP image.' }));
    if (file.size > 2 * 1024 * 1024) return setErrors((x) => ({ ...x, image: 'Image is too large. Maximum size is 2 MB.' }));
    setErrors((x) => ({ ...x, image: '' }));
    setUploading(true);
    try {
      const d = await staffService.uploadImage(file);
      discardFresh(); // replaced an earlier unsaved upload
      fresh.current = d.imagePublicId;
      setF((x) => ({ ...x, imageUrl: d.imageUrl, imagePublicId: d.imagePublicId }));
    } catch (err) {
      setErrors((x) => ({ ...x, image: parseError(err).message }));
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => { discardFresh(); setF((x) => ({ ...x, imageUrl: '', imagePublicId: '' })); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter the food name.';
    const price = Number(f.price);
    if (f.price === '' || !Number.isFinite(price) || price < 0) er.price = 'Enter a valid price.';
    if (!f.category) er.category = 'Choose a category.';
    const prep = Number(f.prepTimeMinutes);
    if (!Number.isInteger(prep) || prep < 1 || prep > 120) er.prepTimeMinutes = '1 to 120 minutes.';
    setErrors(er);
    if (Object.keys(er).length || uploading) return;
    setBusy(true);
    setFormError('');
    const body = {
      name: f.name.trim(), description: f.description.trim(), price, category: f.category, prepTimeMinutes: prep,
      isFeatured: f.isFeatured, isAvailable: f.isAvailable, imageUrl: f.imageUrl || '', imagePublicId: f.imagePublicId || '',
    };
    try {
      if (editing) await staffService.updateFood(food._id, body); else await staffService.createFood(body);
      saved.current = true;
      toast.success(editing ? 'Item updated.' : 'Item added to the menu.');
      onSaved();
    } catch (err) {
      const p = parseError(err);
      setErrors(p.fields);
      setFormError(p.message);
    } finally { setBusy(false); }
  };

  return (
    <Modal title={editing ? 'Edit menu item' : 'Add menu item'} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {formError && <div className="alert alert-error" role="alert">{formError}</div>}
        <div className="img-edit">
          <div className="img-preview"><FoodImage src={f.imageUrl} alt="Preview" category={categories.find((c) => c._id === f.category)?.name} /></div>
          <div>
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
              {uploading ? 'Uploading…' : f.imageUrl ? 'Change photo' : 'Upload photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} disabled={uploading} data-testid="image-input" />
            </label>
            {f.imageUrl && <button type="button" className="linkbtn danger" style={{ marginLeft: 10 }} onClick={removeImage}>Remove</button>}
            <div className="hint">JPG, PNG or WebP, up to 2 MB. Photos are resized automatically.</div>
            {errors.image && <div className="err" role="alert">{errors.image}</div>}
          </div>
        </div>
        <Field label="Name" error={errors.name} htmlFor="fname"><input id="fname" value={f.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Description" htmlFor="fdesc"><textarea id="fdesc" rows={2} maxLength={500} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <div className="row-2">
          <Field label="Price (Rs.)" error={errors.price} htmlFor="fprice"><input id="fprice" type="number" min="0" step="1" inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
          <Field label="Prep time (minutes)" error={errors.prepTimeMinutes} htmlFor="fprep"><input id="fprep" type="number" min="1" max="120" value={f.prepTimeMinutes} onChange={(e) => set('prepTimeMinutes', e.target.value)} /></Field>
        </div>
        <Field label="Category" error={errors.category} htmlFor="fcat">
          <select id="fcat" value={f.category} onChange={(e) => set('category', e.target.value)}>
            <option value="">Select…</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}{c.isActive ? '' : ' (hidden)'}</option>)}
          </select>
        </Field>
        <div className="switches">
          <label><Toggle checked={f.isAvailable} onChange={(v) => set('isAvailable', v)} label="Available" /> Available to order</label>
          <label><Toggle checked={f.isFeatured} onChange={(v) => set('isFeatured', v)} label="Featured" /> Featured on homepage</label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy || uploading}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add item'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function StaffMenu() {
  const toast = useToast();
  const cats = useAsync(() => adminService.categories(), []);
  const [cat, setCat] = useState('');
  const [search, setSearch] = useState('');
  const foods = useAsync(() => staffService.foods({ ...(cat && { category: cat }) }), [cat]);
  const [form, setForm] = useState(null); // null | 'new' | food
  const [busyId, setBusyId] = useState(null);

  const items = useMemo(() => (foods.data?.items || []).filter((i) => !search.trim() || i.name.toLowerCase().includes(search.trim().toLowerCase())), [foods.data, search]);

  const toggle = async (item, value) => {
    setBusyId(item._id);
    try { await staffService.setAvailability(item._id, value); toast.success(`${item.name} is now ${value ? 'available' : 'unavailable'}.`); foods.reload(); }
    catch (err) { toast.error(parseError(err).message); } finally { setBusyId(null); }
  };
  const remove = async (item) => {
    try { await staffService.deleteFood(item._id); toast.success(`${item.name} deleted.`); foods.reload(); }
    catch (err) { toast.error(parseError(err).message); }
  };

  if (cats.loading) return <Loading />;
  if (cats.error) return <ErrorState message={cats.error} onRetry={cats.reload} />;
  const categories = cats.data.categories;

  return (
    <>
      <div className="dash-bar">
        <input className="dash-search" type="search" placeholder="Search menu…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search menu" />
        <button className="btn" onClick={() => setForm('new')} disabled={categories.length === 0}>+ Add item</button>
      </div>
      {categories.length === 0 && <div className="alert alert-info">There are no categories yet. An administrator must create one before items can be added.</div>}
      <div className="chips" style={{ margin: '14px 0' }}>
        <button className={`chip ${!cat ? 'active' : ''}`} onClick={() => setCat('')}>All</button>
        {categories.map((c) => <button key={c._id} className={`chip ${cat === c._id ? 'active' : ''}`} onClick={() => setCat(c._id)}>{c.name}</button>)}
      </div>

      {foods.loading ? <Loading /> : foods.error ? <ErrorState message={foods.error} onRetry={foods.reload} /> : items.length === 0 ? (
        <EmptyState icon="🍽️" title="No items" action={<button className="btn" onClick={() => setForm('new')}>Add the first item</button>}>Nothing matches here yet.</EmptyState>
      ) : (
        <div className="dtable">
          {items.map((i) => (
            <div className="drow menu-row" key={i._id} data-testid="menu-row">
              <div className="mr-main">
                <div className="thumb"><FoodImage src={i.imageUrl} alt={i.name} category={i.category?.name} /></div>
                <div><b>{i.name}</b>{i.isFeatured && <span className="tag-mini">Featured</span>}<div className="meta">{i.category?.name} · {i.prepTimeMinutes} min</div></div>
              </div>
              <div><b>{money(i.price)}</b></div>
              <div className="mr-av"><Toggle checked={i.isAvailable} disabled={busyId === i._id} onChange={(v) => toggle(i, v)} label={`${i.name} available`} /><span className="meta">{i.isAvailable ? 'Available' : 'Unavailable'}</span></div>
              <div className="mr-act"><button className="linkbtn" onClick={() => setForm(i)}>Edit</button><ConfirmButton label="Delete" onConfirm={() => remove(i)} /></div>
            </div>
          ))}
        </div>
      )}
      {form && <FoodForm food={form === 'new' ? null : form} categories={categories} onClose={() => setForm(null)} onSaved={() => { setForm(null); foods.reload(); }} />}
    </>
  );
}

