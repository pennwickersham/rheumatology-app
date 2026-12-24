/* =====================================================================
   RheumCompanion - automatic second copy
   The app's data lives in the web view's localStorage, which a phone may
   clear when it runs low on space. In the installed app every change is
   also written to a file in the app's private storage, and that file is
   read back at launch if localStorage turns up empty. Nothing leaves the
   device. In a browser we ask for persistent storage instead.
   ===================================================================== */
import { Capacitor } from '@capacitor/core';
import { STORAGE_SAVED_EVENT, isUserDataKey, snapshotUserData } from './storage';

const FILE = 'rheum-autosave.json';
const PREVIOUS = 'rheum-autosave-previous.json';
const DELAY_MS = 1500;

let timer = null;
let writing = Promise.resolve();

async function writeCopy() {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const at = { directory: Directory.Data };
  const data = snapshotUserData();
  if (!Object.keys(data).length) return;       // never replace a good copy with nothing
  // Keep the last good file until the new one is complete, in case the app is closed mid-write.
  try { await Filesystem.deleteFile({ path: PREVIOUS, ...at }); } catch { /* none yet */ }
  try { await Filesystem.rename({ from: FILE, to: PREVIOUS, directory: Directory.Data, toDirectory: Directory.Data }); } catch { /* none yet */ }
  await Filesystem.writeFile({
    path: FILE, data: JSON.stringify({ savedAt: new Date().toISOString(), data }), encoding: Encoding.UTF8, ...at,
  });
}

export function flushAutosave() {
  clearTimeout(timer);
  timer = null;
  writing = writing.then(writeCopy).catch(e => console.error('Autosave failed:', e));
  return writing;
}

async function readCopy() {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  for (const path of [FILE, PREVIOUS]) {
    try {
      const { data } = await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 });
      const parsed = JSON.parse(data);
      if (parsed?.data && Object.keys(parsed.data).length) return parsed.data;
    } catch { /* missing or cut off: try the previous one */ }
  }
  return null;
}

// Call once, before the app renders. Returns true if data had to be recovered.
export async function startAutosave() {
  if (!Capacitor.isNativePlatform()) {
    try { await navigator.storage?.persist?.(); } catch { /* optional */ }
    return false;
  }
  let recovered = false;
  try {
    if (!Object.keys(snapshotUserData()).length) {
      const copy = await readCopy();
      if (copy) {
        for (const [key, value] of Object.entries(copy)) {
          if (isUserDataKey(key) && typeof value === 'string') localStorage.setItem(key, value);
        }
        recovered = true;
      }
    }
  } catch (e) {
    console.error('Could not read the saved copy:', e);
  }

  window.addEventListener(STORAGE_SAVED_EVENT, () => {
    clearTimeout(timer);
    timer = setTimeout(flushAutosave, DELAY_MS);
  });
  // Going to the background can be the last chance to write.
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) flushAutosave(); });
  if (!recovered) flushAutosave();
  return recovered;
}
