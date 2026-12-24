import { useState } from 'react';

const labelStyle = { fontSize: 'var(--font-xs)', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const box = { padding: '12px', minWidth: 0 };

// A date the patient may only half remember: year, month and year, or the full date.
// Stored as 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'.
export function WhenInput({ id, label, value, onChange }) {
  const [y0 = '', m0 = '', d0 = ''] = (value || '').split('-');
  const [parts, setParts] = useState({ y: y0, m: m0, d: d0 });
  const set = patch => {
    const p = { ...parts, ...patch };
    if (!p.m) p.d = '';
    setParts(p);
    const yearOk = /^(19|20)\d{2}$/.test(p.y);
    const last = yearOk && p.m ? new Date(Number(p.y), Number(p.m), 0).getDate() : 31;
    const dayOk = p.d && Number(p.d) >= 1 && Number(p.d) <= last;
    onChange(yearOk ? [p.y, p.m, dayOk && p.d.padStart(2, '0')].filter(Boolean).join('-') : '');
  };
  const incomplete = (parts.m || parts.y) && !/^(19|20)\d{2}$/.test(parts.y);
  return (
    <fieldset style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}>
      <legend style={labelStyle}>{label} <span style={{ color: 'var(--text-muted)' }}>(year is enough)</span></legend>
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 1fr', gap: '6px' }}>
        <select aria-label={`${label}: month`} className="input-field" style={box} value={parts.m} onChange={e => set({ m: e.target.value })}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
        </select>
        <input aria-label={`${label}: day`} className="input-field" style={box} inputMode="numeric" maxLength={2} placeholder="Day" disabled={!parts.m} value={parts.d} onChange={e => set({ d: e.target.value.replace(/\D/g, '') })} />
        <input id={id} aria-label={`${label}: year`} className="input-field" style={box} inputMode="numeric" maxLength={4} placeholder="Year" value={parts.y} onChange={e => set({ y: e.target.value.replace(/\D/g, '') })} />
      </div>
      {incomplete && <p style={{ fontSize: 'var(--font-xs)', color: 'var(--warning)', marginTop: '4px' }}>Add a 4-digit year to save this date.</p>}
    </fieldset>
  );
}

export function RecordField({ field, value = '', onChange, id, options }) {
  if (field.type === 'when') return <WhenInput id={id} label={field.label} value={value} onChange={onChange} />;
  const common = { id, value, className: 'input-field', onChange: e => onChange(e.target.value), placeholder: field.placeholder };
  const list = options?.length ? `${id}-list` : undefined;
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={labelStyle}>{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea {...common} rows={3} maxLength={4000} style={{ resize: 'vertical', fontFamily: 'inherit' }} />
      ) : field.type === 'select' ? (
        <select {...common}>
          <option value="">Choose…</option>
          {/* Keep a value from another version of the list instead of dropping it */}
          {[...new Set([...field.options, value].filter(Boolean))].map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input {...common} type={field.type || 'text'} maxLength={field.type === 'date' ? undefined : 200} list={list} autoComplete="off" style={field.type === 'date' ? { colorScheme: 'dark' } : undefined} />
      )}
      {list && <datalist id={list}>{options.map(o => <option key={o} value={o} />)}</datalist>}
    </div>
  );
}
