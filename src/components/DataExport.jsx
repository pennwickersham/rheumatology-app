import { useRef, useState } from 'react';
import { exportEverything, readBackup, applyBackup, lastExportDate } from '../utils/dataExport';
import { formatWhen } from '../utils/healthRecord';

const RESTORED = 'rheum_restored_message';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function takeRestoredMessage() {
  const m = sessionStorage.getItem(RESTORED);
  if (m) setTimeout(() => sessionStorage.removeItem(RESTORED), 0);
  return m || '';
}

export default function DataExport() {
  const fileRef = useRef(null);
  const [msg, setMsg] = useState(takeRestoredMessage);
  const [busy, setBusy] = useState('');
  const [last, setLast] = useState(lastExportDate);

  const onExport = async () => {
    setBusy('export'); setMsg('');
    try {
      const r = await exportEverything();
      setLast(lastExportDate());
      setMsg(`Export ready with your records, ${plural(r.documents, 'uploaded file')} and ${plural(r.photos, 'photo')}. Keep it somewhere private.` +
        (r.missing.length ? ` Not included, because the file is no longer on this device: ${r.missing.join(', ')}.` : ''));
    } catch (e) {
      if (!/cancel/i.test(e?.message || '')) { console.error(e); setMsg('Could not create the export: ' + (e?.message || 'unknown error')); }
    } finally { setBusy(''); }
  };

  const onRestore = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('restore'); setMsg('');
    try {
      const b = await readBackup(file);
      const when = b.exportedAt ? ` from ${new Date(b.exportedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}` : '';
      if (window.confirm(`Restore the backup${when}?\n\nIt replaces the records now in this app (tracker, scores, medicines, health record). Uploaded files and photos already here are kept.`)) {
        const r = await applyBackup(b);
        sessionStorage.setItem(RESTORED, `Backup${when} restored${r.documents || r.photos ? `, with ${plural(r.documents, 'uploaded file')} and ${plural(r.photos, 'photo')}` : ''}.`);
        window.location.assign('/settings');     // reload so every screen reads the restored data
        return;
      }
    } catch (err) {
      setMsg(err.message);
    }
    setBusy('');
  };

  return (
    <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block' }}>
      <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: 'var(--space-sm)' }}>Export and restore all my data</h2>
      <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 'var(--space-md)' }}>
        Your information is saved only on this device. The export is one .zip file with everything: your health record, medicines, tracker,
        scores, uploaded labs and imaging, and flare photos. It includes a PDF to read and spreadsheets to open on a computer.
        Make one regularly, and always before changing phones or deleting the app.
      </p>
      <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
        <button className="btn btn--primary" onClick={onExport} disabled={!!busy}>{busy === 'export' ? 'Preparing…' : 'Export everything'}</button>
        <button className="btn btn--outline" onClick={() => fileRef.current?.click()} disabled={!!busy}>{busy === 'restore' ? 'Reading…' : 'Restore from file'}</button>
        <input ref={fileRef} type="file" aria-label="Backup file" accept=".zip,.json,application/zip,application/x-zip-compressed,application/json" onChange={onRestore} style={{ display: 'none' }} />
      </div>
      <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: 'var(--space-md)' }}>
        {last ? `Last export: ${formatWhen(last)}. ` : 'No export yet. '}The file is not password-protected, so choose a private place for it.
      </p>
      {msg && <p role="status" style={{ fontSize: 'var(--font-sm)', marginTop: 'var(--space-sm)', color: 'var(--text-primary)', lineHeight: 1.5 }}>{msg}</p>}
    </div>
  );
}
