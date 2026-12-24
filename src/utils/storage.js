/**
 * localStorage utility helpers.
 *
 * Every write goes through writeRaw(), which reports failures instead of hiding them
 * (components/StorageWarning.jsx tells the patient) and lets utils/autosave.js keep a
 * second copy of the data in the installed app.
 */

const STORAGE_PREFIX = 'rheum_app_';

// Data the patient entered. Sign-in and subscription keys are not included.
export const USER_DATA_PREFIXES = [STORAGE_PREFIX, 'rheum_assess_'];
export const isUserDataKey = key => !!key && USER_DATA_PREFIXES.some(p => key.startsWith(p));

export const STORAGE_ERROR_EVENT = 'rheum-storage-error';
export const STORAGE_SAVED_EVENT = 'rheum-storage-saved';

// Returns true when the value is safely stored.
export function writeRaw(key, text) {
  try {
    localStorage.setItem(key, text);
  } catch (e) {
    console.error('Storage save error:', e);
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT));
    return false;
  }
  window.dispatchEvent(new CustomEvent(STORAGE_SAVED_EVENT));
  return true;
}

export function saveToStorage(key, value) {
  return writeRaw(STORAGE_PREFIX + key, JSON.stringify(value));
}

export function loadFromStorage(key, defaultValue = null) {
  try {
    const item = localStorage.getItem(STORAGE_PREFIX + key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (e) {
    console.error('Storage load error:', e);
    return defaultValue;
  }
}

export function removeFromStorage(key) {
  localStorage.removeItem(STORAGE_PREFIX + key);
}

export function clearAllStorage() {
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach(k => localStorage.removeItem(k));
}

// All patient-entered data as { key: rawJsonText }.
export function snapshotUserData() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (isUserDataKey(key)) data[key] = localStorage.getItem(key);
  }
  return data;
}
