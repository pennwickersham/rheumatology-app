/* =====================================================================
   RheumCompanion - full export and restore
   One .zip holds everything the patient has put in the app:
     rheumcompanion-backup.json   everything, for restoring into the app
     My-Health-Record.pdf         a copy to read or print
     spreadsheets/*.csv           opens in Excel, Numbers or Google Sheets
     labs-and-imaging/, flare-photos/   the original files
   Restore accepts this .zip and the older .json backups. Built and read on
   the device; the patient picks where the file goes.
   ===================================================================== */
import { Capacitor } from '@capacitor/core';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { loadFromStorage, saveToStorage, snapshotUserData, isUserDataKey } from './storage';
import { getDocuments, getDocumentData, importDocumentData, typeLabel } from './documents';
import { listPhotos, importPhoto, signLabel } from './photoVault';
import { getMyMeds } from './myMeds';
import { getMedicationById } from '../data/medications';
import { describeSchedule, getDoseLog, getHoldLog, siteLabel, holdReasonLabel, todayKey } from './medSchedule';
import { getScoresEntries, getJointEntries, jointLabel } from './assessments';
import { getTrackerData } from './tracker';
import { PROFILE_FIELDS, RECORD_SECTIONS, getHealthRecord, sortedItems } from './healthRecord';

const APP = 'RheumCompanion';
const VERSION = 2;
const MANIFEST = 'rheumcompanion-backup.json';
const LAST_EXPORT_KEY = 'last_full_export';
const AUTH_KEY = 'rheum_auth_user';

/* ---------- bytes ---------- */
function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes) {
  const parts = [];
  for (let i = 0; i < bytes.length; i += 0x8000) parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
  return btoa(parts.join(''));
}

/* ---------- spreadsheets ---------- */
// Text that starts like a formula gets a leading apostrophe so a spreadsheet shows it instead of running it.
function cell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(headers, rows) {
  return '\uFEFF' + [headers, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const medName = id => getMedicationById(id)?.genericName || getMyMeds().find(m => m.id === id)?.name || id.replace(/^custom:/, '');
const localDay = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const joinList = v => (Array.isArray(v) ? v.join('; ') : v);

export function buildSpreadsheets() {
  const files = {};
  const add = (name, headers, rows) => { if (rows.length) files[name] = toCsv(headers, rows); };

  const record = getHealthRecord();
  add('about-me.csv', ['Item', 'Value'], PROFILE_FIELDS.filter(f => record.profile[f.name]).map(f => [f.label, record.profile[f.name]]));
  for (const s of RECORD_SECTIONS) {
    add(`${s.title.toLowerCase().replace(/[^a-z]+/g, '-')}.csv`, s.fields.map(f => f.label),
      sortedItems(record, s).map(it => s.fields.map(f => it[f.name])));
  }

  add('current-medicines.csv', ['Medicine', 'Brand names', 'Dose', 'Schedule', 'Started', 'Reminder time', 'On hold since', 'Hold reason'],
    getMyMeds().map(m => [medName(m.id), getMedicationById(m.id)?.brandNames.join('; '), m.dose, describeSchedule(m), m.start, m.time,
      m.hold?.since, m.hold && holdReasonLabel(m.hold.reason)]));
  add('dose-log.csv', ['Date', 'Medicine', 'Injection site'], getDoseLog().map(d => [d.date, medName(d.medId), d.site && siteLabel(d.site)]));
  add('medicine-holds.csv', ['Medicine', 'Start', 'End', 'Reason'], getHoldLog().map(h => [h.name || medName(h.medId), h.start, h.end, holdReasonLabel(h.reason)]));

  const days = getTrackerData();
  const custom = [...new Set(days.flatMap(e => Object.keys(e.custom || {})))];
  add('symptom-tracker.csv',
    ['Date', 'Pain', 'Stiffness', 'Fatigue', 'Swelling', 'Rash', ...custom, 'Foods', 'Triggers', 'Medications', 'Notes'],
    days.map(e => [e.date, e.pain, e.stiffness, e.fatigue, e.swelling, e.rash ? 'Yes' : 'No', ...custom.map(k => e.custom?.[k]),
      joinList(e.foods), joinList(e.triggers), joinList(e.medications), e.notes]));

  add('symptom-scores.csv', ['Date', 'Pain', 'Patient global', 'Fatigue', 'Stiffness severity', 'Morning stiffness (minutes)'],
    getScoresEntries().map(e => [localDay(e.date), e.pain, e.ptGlobal, e.fatigue, e.stiffSev, e.stiffMin]));
  const marked = (e, k) => Object.entries(e.joints || {}).filter(([, j]) => j?.[k]).map(([id]) => jointLabel(id)).join('; ');
  add('joint-counts.csv', ['Date', 'Joint set', 'Tender (28)', 'Swollen (28)', 'Tender (68)', 'Swollen (66)', 'Tender joints', 'Swollen joints'],
    getJointEntries().map(e => [localDay(e.date), e.set || 28, e.tjc28, e.sjc28, e.tjc68, e.sjc66, marked(e, 't'), marked(e, 's')]));

  add('labs-and-imaging-list.csv', ['Date', 'Type', 'Title', 'Original file name'], getDocuments().map(d => [d.date, typeLabel(d.type), d.title, d.fileName]));
  return files;
}

/* ---------- build ---------- */
const slug = s => (s || '').normalize('NFKD').replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
const extOf = mime => (mime === 'application/pdf' ? 'pdf' : (mime?.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace(/[^a-z0-9]/gi, ''));

// Name, email, ZIP and conditions from sign-up. The password is never exported.
function exportAccount() {
  try {
    const u = JSON.parse(localStorage.getItem(AUTH_KEY));
    if (!u || u.id === 'default_user') return undefined;
    return { name: u.name, email: u.email, zip: u.zip, diseases: u.diseases };
  } catch { return undefined; }
}

export async function buildFullExport() {
  const files = {};
  const stored = bytes => [bytes, { level: 0 }];       // photos and PDFs are already compressed
  const missing = [];

  const documents = [];
  for (const d of getDocuments()) {
    const b64 = await getDocumentData(d.id);
    if (!b64) { missing.push(d.title); continue; }
    const path = `labs-and-imaging/${[d.date, slug(d.title), d.id.slice(-6)].filter(Boolean).join('_')}.${extOf(d.mimeType)}`;
    files[path] = stored(base64ToBytes(b64));
    documents.push({ id: d.id, path });
  }

  const photos = [];
  for (const p of await listPhotos()) {
    const { blob, thumb, ...meta } = p;
    void thumb;                                         // rebuilt on restore
    const path = `flare-photos/${p.date}_${slug(signLabel(p.sign))}_${p.id.slice(-6)}.jpg`;
    files[path] = stored(new Uint8Array(await blob.arrayBuffer()));
    photos.push({ meta, path });
  }

  for (const [name, csv] of Object.entries(buildSpreadsheets())) files[`spreadsheets/${name}`] = strToU8(csv);

  const { buildHealthRecordPdf } = await import('./healthRecordPdf');
  files['My-Health-Record.pdf'] = new Uint8Array(buildHealthRecordPdf({ includePrivate: true }).output('arraybuffer'));

  files[MANIFEST] = strToU8(JSON.stringify({
    app: APP, version: VERSION, exportedAt: new Date().toISOString(),
    account: exportAccount(), data: snapshotUserData(), documents, photos,
  }));
  files['READ-ME.txt'] = strToU8([
    'RheumCompanion export, ' + todayKey(), '',
    'My-Health-Record.pdf: a copy to read or print.',
    'spreadsheets: open these in Excel, Numbers or Google Sheets.',
    'labs-and-imaging and flare-photos: your original files.',
    MANIFEST + ': used by the app when you restore.', '',
    'To restore: in the app, open Settings, tap "Restore from file", and choose this whole .zip file.',
    'This file holds private health information and is not password-protected. Keep it somewhere safe.',
    ...(missing.length ? ['', 'These uploads were listed in the app but their files were not on the device, so they are not included:', ...missing.map(t => '- ' + t)] : []),
  ].join('\r\n'));

  return { bytes: zipSync(files, { level: 6 }), documents: documents.length, photos: photos.length, missing };
}

/* ---------- hand the file to the patient ---------- */
async function saveBytes(bytes, name) {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const at = { path: name, directory: Directory.Cache };
    // In pieces, so a large export does not cross the native bridge as one huge string.
    // The size is a multiple of 3 so each piece is valid base64 on its own.
    const STEP = 3 * 512 * 1024;
    await Filesystem.writeFile({ ...at, data: bytesToBase64(bytes.subarray(0, STEP)) });
    for (let i = STEP; i < bytes.length; i += STEP) {
      await Filesystem.appendFile({ ...at, data: bytesToBase64(bytes.subarray(i, i + STEP)) });
    }
    const { uri } = await Filesystem.getUri(at);
    await Share.share({ title: 'RheumCompanion export', url: uri, dialogTitle: 'Save your export' });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export async function exportEverything() {
  const result = await buildFullExport();
  await saveBytes(result.bytes, `RheumCompanion-Export-${todayKey()}.zip`);   // throws if the share sheet is closed
  saveToStorage(LAST_EXPORT_KEY, todayKey());
  return result;
}

export const lastExportDate = () => loadFromStorage(LAST_EXPORT_KEY, null);

/* ---------- restore ---------- */
const BAD_FILE = 'That file is not a RheumCompanion backup.';
const isJson = text => { try { JSON.parse(text); return true; } catch { return false; } };

// Reads and checks the file without changing anything. Pass the result to applyBackup().
export async function readBackup(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let entries = {};
  let text;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {        // "PK": a zip
    try { entries = unzipSync(bytes); } catch { throw new Error('That .zip file is damaged or incomplete.'); }
    // The manifest may sit inside a folder if the patient unzipped and re-zipped the export.
    const found = Object.keys(entries).find(k => k === MANIFEST || (k.endsWith('/' + MANIFEST) && !k.startsWith('__MACOSX')));
    if (!found) throw new Error(BAD_FILE);
    const prefix = found.slice(0, -MANIFEST.length);
    if (prefix) entries = Object.fromEntries(Object.entries(entries).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]));
    text = strFromU8(entries[MANIFEST]);
  } else {
    text = strFromU8(bytes);
  }

  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error(BAD_FILE); }
  if (parsed?.app !== APP || typeof parsed.data !== 'object' || parsed.data === null) throw new Error(BAD_FILE);
  if (parsed.version > VERSION) throw new Error('This backup was made by a newer version of the app. Update the app, then try again.');

  const data = Object.fromEntries(Object.entries(parsed.data).filter(([k, v]) => isUserDataKey(k) && typeof v === 'string' && isJson(v)));
  // Ids become file names on the phone, so only the app's own id format is accepted.
  const documents = (Array.isArray(parsed.documents) ? parsed.documents : []).filter(d => /^doc_\w+$/.test(d?.id) && entries[d.path]);
  const photos = (Array.isArray(parsed.photos) ? parsed.photos : []).filter(p => /^ph_\w+$/.test(p?.meta?.id) && entries[p.path]);
  return { exportedAt: parsed.exportedAt, account: parsed.account, data, documents, photos, entries };
}

function restoreAccount(account) {
  if (!account || typeof account !== 'object') return;
  let current = {};
  try { current = JSON.parse(localStorage.getItem(AUTH_KEY)) || {}; } catch { /* start fresh */ }
  const clean = Object.fromEntries(['name', 'email', 'zip'].filter(k => typeof account[k] === 'string').map(k => [k, account[k]]));
  if (Array.isArray(account.diseases)) clean.diseases = account.diseases.filter(d => typeof d === 'string');
  const id = !current.id || current.id === 'default_user' ? 'user_restored' : current.id;
  localStorage.setItem(AUTH_KEY, JSON.stringify({ ...current, ...clean, id, verified: true }));
}

const DOC_KEY = 'rheum_app_documents';

// Anything in the backup replaces what is on the device. Uploads and photos already here are kept.
export async function applyBackup(b) {
  for (const d of b.documents) await importDocumentData(d.id, bytesToBase64(b.entries[d.path]));
  for (const p of b.photos) await importPhoto(p.meta, new Blob([b.entries[p.path]], { type: 'image/jpeg' }));

  const data = { ...b.data };
  if (data[DOC_KEY]) {
    const incoming = JSON.parse(data[DOC_KEY]);
    if (Array.isArray(incoming)) {
      const ids = new Set(incoming.map(d => d?.id));
      data[DOC_KEY] = JSON.stringify([...incoming, ...getDocuments().filter(d => !ids.has(d.id))]);
    }
  }

  // All or nothing: put the old values back if the phone runs out of room part-way.
  const before = Object.keys(data).map(k => [k, localStorage.getItem(k)]);
  try {
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  } catch {
    for (const [k] of before) localStorage.removeItem(k);
    for (const [k, v] of before) if (v !== null) localStorage.setItem(k, v);
    throw new Error('There is not enough space to restore this backup. Nothing was changed in your records.');
  }
  restoreAccount(b.account);
  const { flushAutosave } = await import('./autosave');
  if (Capacitor.isNativePlatform()) await flushAutosave();
  return { items: Object.keys(data).length, documents: b.documents.length, photos: b.photos.length };
}
