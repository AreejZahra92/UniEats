import { useEffect, useMemo, useState } from 'react';
import { Loading, ErrorState } from '../../components/States';
import { Field, Toggle } from '../../components/UiBits';
import useAsync from '../../hooks/useAsync';
import { adminService } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const INTERVALS = [10, 15, 20, 30, 45, 60];
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export default function AdminSettings() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => adminService.settings(), []);
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) {
      const s = data.settings;
      setF({ cafeteriaName: s.cafeteriaName, ordersEnabled: s.ordersEnabled, asapEnabled: s.asapEnabled, open: s.operatingHours.open, close: s.operatingHours.close, days: s.operatingHours.days, slotIntervalMinutes: s.slotIntervalMinutes, maxOrdersPerSlot: s.maxOrdersPerSlot, minLeadTimeMinutes: s.minLeadTimeMinutes });
    }
  }, [data]);

  const slotCount = useMemo(() => (f && f.open < f.close ? Math.floor((mins(f.close) - mins(f.open)) / Number(f.slotIntervalMinutes || 15)) : 0), [f]);
  if (loading && !f) return <Loading />;
  if (error && !f) return <ErrorState message={error} onRetry={reload} />;
  if (!f) return <Loading />;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.cafeteriaName.trim().length < 2) er.cafeteriaName = 'Enter the cafeteria name.';
    if (!f.open || !f.close || f.open >= f.close) er.close = 'Closing time must be after opening time.';
    if (f.days.length === 0) er.days = 'Choose at least one open day.';
    const max = Number(f.maxOrdersPerSlot); if (!Number.isInteger(max) || max < 1 || max > 200) er.maxOrdersPerSlot = '1 to 200.';
    const lead = Number(f.minLeadTimeMinutes); if (!Number.isInteger(lead) || lead < 0 || lead > 240) er.minLeadTimeMinutes = '0 to 240 minutes.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true); setFormError('');
    try {
      await adminService.saveSettings({
        cafeteriaName: f.cafeteriaName.trim(), ordersEnabled: f.ordersEnabled, asapEnabled: f.asapEnabled,
        operatingHours: { open: f.open, close: f.close, days: [...f.days].sort() },
        slotIntervalMinutes: Number(f.slotIntervalMinutes), maxOrdersPerSlot: max, minLeadTimeMinutes: lead,
      });
      toast.success('Settings saved. Students see the changes immediately.');
      reload();
    } catch (err) { const p = parseError(err); setErrors(p.fields); setFormError(p.message); } finally { setBusy(false); }
  };

  return (
    <form className="settings-grid" onSubmit={submit} noValidate>
      {formError && <div className="alert alert-error" role="alert" style={{ gridColumn: '1 / -1' }}>{formError}</div>}
      <section className="panel form">
        <h3>Ordering</h3>
        <Field label="Cafeteria name" error={errors.cafeteriaName} htmlFor="s-name"><input id="s-name" value={f.cafeteriaName} onChange={(e) => set('cafeteriaName', e.target.value)} /></Field>
        <div className="switches">
          <label><Toggle checked={f.ordersEnabled} onChange={(v) => set('ordersEnabled', v)} label="Accept online orders" /> Accept online orders <span className="meta">(turn off to pause ordering, e.g. when closing early)</span></label>
          <label><Toggle checked={f.asapEnabled} onChange={(v) => set('asapEnabled', v)} label="Allow ASAP" /> Allow ASAP pickup</label>
        </div>
      </section>
      <section className="panel form">
        <h3>Opening hours (Pakistan time)</h3>
        <div className="row-2">
          <Field label="Opens" htmlFor="s-open"><input id="s-open" type="time" value={f.open} onChange={(e) => set('open', e.target.value)} /></Field>
          <Field label="Closes" error={errors.close} htmlFor="s-close"><input id="s-close" type="time" value={f.close} onChange={(e) => set('close', e.target.value)} /></Field>
        </div>
        <div className="field">
          <label>Open days</label>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {DAYS.map((d, i) => (
              <button type="button" key={d} className={`chip ${f.days.includes(i) ? 'active' : ''}`} aria-pressed={f.days.includes(i)} onClick={() => set('days', f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i])}>{d}</button>
            ))}
          </div>
          {errors.days && <div className="err">{errors.days}</div>}
        </div>
      </section>
      <section className="panel form">
        <h3>Pickup slots</h3>
        <Field label="Slot length" htmlFor="s-int">
          <select id="s-int" value={f.slotIntervalMinutes} onChange={(e) => set('slotIntervalMinutes', e.target.value)}>{INTERVALS.map((n) => <option key={n} value={n}>{n} minutes</option>)}</select>
        </Field>
        <div className="row-2">
          <Field label="Max orders per slot" error={errors.maxOrdersPerSlot} htmlFor="s-max"><input id="s-max" type="number" min="1" max="200" value={f.maxOrdersPerSlot} onChange={(e) => set('maxOrdersPerSlot', e.target.value)} /></Field>
          <Field label="Minimum lead time (min)" error={errors.minLeadTimeMinutes} htmlFor="s-lead"><input id="s-lead" type="number" min="0" max="240" value={f.minLeadTimeMinutes} onChange={(e) => set('minLeadTimeMinutes', e.target.value)} /></Field>
        </div>
        <p className="meta" style={{ margin: 0 }}>{slotCount > 0 ? `${slotCount} slots per day, up to ${slotCount * (Number(f.maxOrdersPerSlot) || 0)} slot orders per day.` : 'Set valid opening hours to see the slot count.'}</p>
      </section>
      <div style={{ gridColumn: '1 / -1' }}><button className="btn btn-lg" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  );
}
