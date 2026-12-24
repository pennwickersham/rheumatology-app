import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { RecordField } from '../components/RecordFields';
import DataExport from '../components/DataExport';
import { diseases } from '../data/diseases';
import { medications } from '../data/medications';
import { getMyMeds } from '../utils/myMeds';
import {
  PROFILE_FIELDS, RECORD_SECTIONS, getHealthRecord, sortedItems, itemDetails, saveProfile, saveItem, deleteItem, fieldText,
} from '../utils/healthRecord';

const NOT_SAVED = 'Not saved: this device is out of space for the app.';
const SUGGEST = {
  diseases: diseases.map(d => d.name),
  medications: medications.flatMap(m => [m.genericName, ...m.brandNames]).filter((x, i, a) => a.indexOf(x) === i).sort(),
};

function RecordForm({ idPrefix, fields, initial, onSave, onCancel, requireFirst }) {
  const [values, setValues] = useState(initial || {});
  const [error, setError] = useState('');
  const submit = e => {
    e.preventDefault();
    if (requireFirst && !(values[fields[0].name] || '').trim()) { setError(`Fill in "${fields[0].label}" first.`); return; }
    if (!onSave(values)) setError(NOT_SAVED);
  };
  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 'var(--space-md)', padding: 'var(--space-md) 0' }}>
      {fields.map(f => (
        <RecordField
          key={f.name} id={`${idPrefix}-${f.name}`} field={f} value={values[f.name]}
          options={f.list || SUGGEST[f.suggest]}
          onChange={v => { setValues(p => ({ ...p, [f.name]: v })); setError(''); }}
        />
      ))}
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 'var(--font-sm)' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
        <button type="submit" className="btn btn--primary">Save</button>
        <button type="button" className="btn btn--outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function SectionCard({ title, hint, icon, count, open, onToggle, children }) {
  return (
    <div className="card glass-morphism" style={{ display: 'block', padding: 0, marginBottom: 'var(--space-md)' }}>
      <button
        type="button" onClick={onToggle} aria-expanded={open}
        style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', width: '100%', padding: 'var(--space-lg)', background: 'none', border: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
      >
        <Icon name={icon} size={22} color="var(--accent-primary)" />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontWeight: 700, color: 'var(--text-primary)' }}>{title}</span>
          <span style={{ display: 'block', fontSize: 'var(--font-xs)', color: 'var(--text-muted)', lineHeight: 1.4 }}>{hint}</span>
        </span>
        <span style={{ fontSize: 'var(--font-sm)', color: count ? 'var(--accent-primary)' : 'var(--text-muted)', fontWeight: 700 }}>{count || 'Add'}</span>
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={18} />
      </button>
      {open && <div style={{ padding: '0 var(--space-lg) var(--space-lg)' }}>{children}</div>}
    </div>
  );
}

function ListSection({ section, record, onChange }) {
  const [editing, setEditing] = useState(null);        // null, 'new' or an item id
  const items = sortedItems(record, section);

  const save = (values, id) => {
    const r = saveItem(section.key, values, id);
    if (r.ok) { onChange(r.record); setEditing(null); }
    return r.ok;
  };
  const remove = it => {
    if (window.confirm(`Delete "${it.name}" from your health record?`)) onChange(deleteItem(section.key, it.id).record);
  };

  return (
    <>
      {items.map(it => (editing === it.id ? (
        <RecordForm key={it.id} idPrefix={`${section.key}-edit`} fields={section.fields} initial={it} requireFirst onSave={v => save(v, it.id)} onCancel={() => setEditing(null)} />
      ) : (
        <div key={it.id} style={{ padding: 'var(--space-md) 0', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{it.name}</div>
          <div style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', lineHeight: 1.5, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{itemDetails(section, it).join(' · ')}</div>
          <div style={{ display: 'flex', gap: '6px', marginTop: 'var(--space-sm)' }}>
            <button className="btn btn--outline btn--sm" onClick={() => setEditing(it.id)} aria-label={`Edit ${it.name}`}>Edit</button>
            <button className="btn btn--outline btn--sm" onClick={() => remove(it)} aria-label={`Delete ${it.name}`}>Delete</button>
          </div>
        </div>
      )))}
      {editing === 'new' ? (
        <RecordForm idPrefix={`${section.key}-new`} fields={section.fields} requireFirst onSave={v => save(v)} onCancel={() => setEditing(null)} />
      ) : (
        <button className="btn btn--primary btn--sm" style={{ marginTop: 'var(--space-sm)' }} onClick={() => setEditing('new')}>Add {section.one}</button>
      )}
    </>
  );
}

function Profile({ record, onChange }) {
  const filled = PROFILE_FIELDS.filter(f => record.profile[f.name]);
  const [editing, setEditing] = useState(!filled.length);
  if (editing) {
    return (
      <RecordForm
        idPrefix="profile" fields={PROFILE_FIELDS} initial={record.profile}
        onSave={v => { const r = saveProfile(v); if (r.ok) { onChange(r.record); setEditing(false); } return r.ok; }}
        onCancel={() => setEditing(false)}
      />
    );
  }
  return (
    <>
      {filled.map(f => (
        <div key={f.name} style={{ padding: '6px 0', fontSize: 'var(--font-sm)', overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
          <span style={{ color: 'var(--text-muted)' }}>{f.label}: </span>{fieldText(f, record.profile[f.name])}
        </div>
      ))}
      <button className="btn btn--primary btn--sm" style={{ marginTop: 'var(--space-sm)' }} onClick={() => setEditing(true)}>{filled.length ? 'Edit' : 'Add my details'}</button>
    </>
  );
}

export default function HealthRecord() {
  const navigate = useNavigate();
  const [record, setRecord] = useState(getHealthRecord);
  const [open, setOpen] = useState(null);
  const [withInsurance, setWithInsurance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const toggle = key => setOpen(o => (o === key ? null : key));
  const medCount = getMyMeds().length;

  const onPdf = async () => {
    setBusy(true); setStatus('');
    try {
      const { exportHealthRecordPdf } = await import('../utils/healthRecordPdf');
      await exportHealthRecordPdf({ includePrivate: withInsurance });
      setStatus('PDF ready.');
    } catch (e) {
      if (!/cancel/i.test(e?.message || '')) setStatus('Could not create the PDF: ' + (e?.message || 'unknown error'));
    } finally { setBusy(false); }
  };

  return (
    <div className="page-enter" style={{ paddingBottom: 'var(--space-3xl)' }}>
      <div className="section-header">
        <h1 className="section-header__title" style={{ fontSize: 'var(--font-3xl)' }}>My Health Record</h1>
        <p className="section-header__subtitle">Your medical history in one place, saved on this device</p>
      </div>

      <SectionCard title="About me" hint="Date of birth, emergency contact, notes" icon="user" count={Object.keys(record.profile).length} open={open === 'profile'} onToggle={() => toggle('profile')}>
        <Profile record={record} onChange={setRecord} />
      </SectionCard>

      <SectionCard title="Current medicines" hint="Doses, schedules and reminders are in My Medications" icon="pill" count={medCount} open={false} onToggle={() => navigate('/my-medications')} />

      {RECORD_SECTIONS.map(s => (
        <SectionCard key={s.key} title={s.title} hint={s.hint} icon={s.icon} count={record[s.key].length} open={open === s.key} onToggle={() => toggle(s.key)}>
          <ListSection section={s} record={record} onChange={setRecord} />
        </SectionCard>
      ))}

      <SectionCard title="Lab reports and scans" hint="Photos and PDFs of your results" icon="file" open={false} count="Open" onToggle={() => navigate('/documents')} />

      <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block', margin: 'var(--space-xl) 0 var(--space-lg)' }}>
        <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: 'var(--space-sm)' }}>PDF for a doctor</h2>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 'var(--space-md)' }}>
          Your health record and current medicines, ready to print, email or attach to a portal message.
        </p>
        <label style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: 'var(--font-sm)', marginBottom: 'var(--space-md)' }}>
          <input type="checkbox" checked={withInsurance} onChange={e => setWithInsurance(e.target.checked)} style={{ width: '20px', height: '20px' }} />
          Include insurance details
        </label>
        <button className="btn btn--primary" onClick={onPdf} disabled={busy}>{busy ? 'Preparing…' : 'Create PDF'}</button>
        {status && <p role="status" style={{ fontSize: 'var(--font-sm)', marginTop: 'var(--space-md)', color: 'var(--text-secondary)' }}>{status}</p>}
      </div>

      <DataExport />

      <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: 'var(--space-lg)', lineHeight: 1.5 }}>
        You enter this information yourself. It is not an official medical record, and RheumCompanion never uploads it.
      </p>
    </div>
  );
}
