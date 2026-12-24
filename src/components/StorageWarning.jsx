import { useEffect, useState } from 'react';
import { STORAGE_ERROR_EVENT } from '../utils/storage';

// Shown when the device refuses to store something, so an entry is never lost silently.
export default function StorageWarning() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(true);
    window.addEventListener(STORAGE_ERROR_EVENT, on);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, on);
  }, []);
  if (!show) return null;
  return (
    <div role="alert" style={{
      position: 'fixed', left: '12px', right: '12px', bottom: '96px', zIndex: 9000, maxWidth: '480px', margin: '0 auto',
      background: 'var(--bg-secondary)', border: '1px solid var(--danger)', borderRadius: '12px', padding: '14px',
      fontSize: 'var(--font-sm)', lineHeight: 1.5, color: 'var(--text-primary)',
    }}>
      <strong style={{ color: 'var(--danger)' }}>Your last change was not saved.</strong> The space this app can use is full.
      Export your data in Settings, then clear old chat messages or tracker entries and try again.
      <button type="button" className="btn btn--outline btn--sm" style={{ marginTop: '10px', display: 'block' }} onClick={() => setShow(false)}>OK</button>
    </div>
  );
}
