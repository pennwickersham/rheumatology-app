/* =====================================================================
   RheumCompanion - My Health Record
   Medical history the patient keeps in one place: about me, conditions,
   allergies, past medicines, surgeries, vaccines, lab values, family
   history, visits, care team and insurance. Stored on this device with
   the rest of the app's data. RECORD_SECTIONS drives the screen, the PDF
   and the spreadsheet export, so a field added here appears in all three.
   Current medicines live in My Medications (utils/myMeds.js).
   ===================================================================== */
import { loadFromStorage, saveToStorage } from './storage';

const KEY = 'health_record';

export const PROFILE_FIELDS = [
  { name: 'fullName', label: 'Full name' },
  { name: 'dob', label: 'Date of birth', type: 'date' },
  { name: 'sex', label: 'Sex', type: 'select', options: ['Female', 'Male', 'Intersex', 'Prefer not to say'] },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'height', label: 'Height', placeholder: 'e.g. 5 ft 6 in' },
  { name: 'weight', label: 'Weight', placeholder: 'e.g. 150 lb' },
  { name: 'bloodType', label: 'Blood type', type: 'select', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Not sure'] },
  { name: 'smoking', label: 'Tobacco use', type: 'select', options: ['Never', 'Former', 'Current'] },
  { name: 'alcohol', label: 'Alcohol use', type: 'select', options: ['None', 'Occasional', 'Weekly', 'Daily'] },
  { name: 'pregnancy', label: 'Pregnancy or plans', type: 'select', options: ['Not applicable', 'Pregnant', 'Breastfeeding', 'Planning a pregnancy', 'Not planning a pregnancy'] },
  { name: 'emergencyName', label: 'Emergency contact' },
  { name: 'emergencyPhone', label: 'Emergency contact phone', type: 'tel' },
  { name: 'notes', label: 'Anything else your care team should know', type: 'textarea' },
];

// The first field of each section is its title and is required. `when` is the field used for sorting.
export const RECORD_SECTIONS = [
  {
    key: 'conditions', title: 'Conditions and diagnoses', one: 'condition', icon: 'clipboard',
    hint: 'Rheumatic and other conditions, such as high blood pressure or diabetes', when: 'since',
    fields: [
      { name: 'name', label: 'Condition', placeholder: 'e.g. Rheumatoid arthritis', suggest: 'diseases' },
      { name: 'since', label: 'Diagnosed', type: 'when' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'In remission', 'Resolved'] },
      { name: 'doctor', label: 'Treated by' },
      { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'e.g. RF and anti-CCP positive' },
    ],
  },
  {
    key: 'allergies', title: 'Allergies and reactions', one: 'allergy', icon: 'alert-triangle',
    hint: 'Medicines, latex, contrast dye, foods',
    fields: [
      { name: 'name', label: 'Allergy', placeholder: 'e.g. Sulfa antibiotics' },
      { name: 'reaction', label: 'What happened', placeholder: 'e.g. Hives' },
      { name: 'severity', label: 'How serious', type: 'select', options: ['Mild', 'Moderate', 'Severe', 'Not sure'] },
    ],
  },
  {
    key: 'pastMeds', title: 'Past medicines', one: 'past medicine', icon: 'pill',
    hint: 'What you tried and why it stopped. Insurance often asks for this before approving a new medicine', when: 'stop',
    fields: [
      { name: 'name', label: 'Medicine', placeholder: 'e.g. Methotrexate', suggest: 'medications' },
      { name: 'dose', label: 'Dose', placeholder: 'e.g. 15 mg weekly' },
      { name: 'start', label: 'Started', type: 'when' },
      { name: 'stop', label: 'Stopped', type: 'when' },
      { name: 'reason', label: 'Why it stopped', type: 'select', options: ['Did not work', 'Stopped working', 'Side effect', 'Allergic reaction', 'Cost or insurance', 'Pregnancy or planning', 'Condition improved', 'Other'] },
      { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'e.g. Liver tests went up' },
    ],
  },
  {
    key: 'surgeries', title: 'Surgeries and hospital stays', one: 'surgery or hospital stay', icon: 'activity',
    hint: 'Joint replacements, procedures, joint injections, admissions', when: 'date',
    fields: [
      { name: 'name', label: 'Surgery, procedure or reason', placeholder: 'e.g. Right knee replacement' },
      { name: 'date', label: 'Date', type: 'when' },
      { name: 'place', label: 'Hospital or surgeon' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
  },
  {
    key: 'vaccines', title: 'Vaccines', one: 'vaccine', icon: 'shield',
    hint: 'Useful before starting or changing an immune-suppressing medicine', when: 'date',
    fields: [
      { name: 'name', label: 'Vaccine', placeholder: 'e.g. Shingles (Shingrix) dose 2', list: ['Influenza (flu)', 'COVID-19', 'Pneumococcal', 'Shingles (Shingrix) dose 1', 'Shingles (Shingrix) dose 2', 'RSV', 'Hepatitis B', 'Tdap (tetanus)', 'HPV', 'MMR (live)', 'Varicella (live)'] },
      { name: 'date', label: 'Date', type: 'when' },
      { name: 'notes', label: 'Notes' },
    ],
  },
  {
    key: 'labs', title: 'Lab values', one: 'lab value', icon: 'droplet',
    hint: 'Type in results you want to follow. Add photos or PDFs of reports in Labs & Imaging', when: 'date',
    fields: [
      { name: 'name', label: 'Test', placeholder: 'e.g. CRP', list: ['CRP', 'ESR (sed rate)', 'Hemoglobin', 'White blood cells', 'Neutrophils', 'Platelets', 'Creatinine', 'eGFR', 'ALT', 'AST', 'Albumin', 'Uric acid', 'Rheumatoid factor', 'Anti-CCP', 'ANA', 'Anti-dsDNA', 'Complement C3', 'Complement C4', 'Urine protein/creatinine ratio', 'Vitamin D', 'CK (muscle enzyme)', 'IgG', 'Hepatitis B screening', 'Hepatitis C screening', 'TB blood test', 'Bone density (DXA) T-score'] },
      { name: 'value', label: 'Result', placeholder: 'e.g. 12' },
      { name: 'unit', label: 'Unit', placeholder: 'e.g. mg/L' },
      { name: 'range', label: 'Normal range on the report', placeholder: 'e.g. under 8' },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'notes', label: 'Notes' },
    ],
  },
  {
    key: 'visits', title: 'Visits', one: 'visit', icon: 'stethoscope',
    hint: 'What was decided, and what to do next', when: 'date',
    fields: [
      { name: 'name', label: 'Reason or type of visit', placeholder: 'e.g. Rheumatology follow-up' },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'doctor', label: 'Who you saw' },
      { name: 'plan', label: 'What was decided', type: 'textarea' },
      { name: 'followUp', label: 'Next steps or questions', type: 'textarea' },
    ],
  },
  {
    key: 'family', title: 'Family history', one: 'family history item', icon: 'user',
    hint: 'Autoimmune disease, heart disease, blood clots, cancer',
    fields: [
      { name: 'name', label: 'Condition', placeholder: 'e.g. Lupus' },
      { name: 'relative', label: 'Relative', placeholder: 'e.g. Mother' },
      { name: 'notes', label: 'Notes' },
    ],
  },
  {
    key: 'careTeam', title: 'Doctors and pharmacy', one: 'contact', icon: 'phone',
    hint: 'Rheumatologist, primary care, specialists, pharmacy',
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'role', label: 'Role', type: 'select', options: ['Rheumatologist', 'Primary care', 'Specialist', 'Infusion center', 'Physical or occupational therapy', 'Pharmacy', 'Specialty pharmacy', 'Other'] },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'fax', label: 'Fax', type: 'tel' },
      { name: 'notes', label: 'Address or notes', type: 'textarea' },
    ],
  },
  {
    key: 'insurance', title: 'Insurance', one: 'insurance plan', icon: 'lock', private: true,
    hint: 'Left out of the PDF unless you choose to include it',
    fields: [
      { name: 'name', label: 'Plan', placeholder: 'e.g. Blue Cross PPO' },
      { name: 'member', label: 'Member ID' },
      { name: 'group', label: 'Group number' },
      { name: 'rx', label: 'Rx BIN / PCN' },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'notes', label: 'Notes', placeholder: 'e.g. Copay card, prior authorization dates' },
    ],
  },
];

export const getSection = key => RECORD_SECTIONS.find(s => s.key === key);

export function getHealthRecord() {
  const r = loadFromStorage(KEY, {}) || {};
  const out = { profile: r.profile && typeof r.profile === 'object' ? r.profile : {} };
  for (const s of RECORD_SECTIONS) out[s.key] = Array.isArray(r[s.key]) ? r[s.key] : [];
  return out;
}

// Newest first when the section has dates; undated items go last. Otherwise the order entered.
export function sortedItems(record, section) {
  const list = record[section.key] || [];
  if (!section.when) return list;
  return [...list].sort((a, b) => (b[section.when] || '').localeCompare(a[section.when] || ''));
}

const tidy = (fields, values) => Object.fromEntries(
  fields.map(f => [f.name, String(values[f.name] ?? '').trim()]).filter(([, v]) => v));

// Each save returns { ok, record }. ok is false when the device could not store it.
function commit(record) {
  const ok = saveToStorage(KEY, { ...record, updatedAt: new Date().toISOString() });
  return { ok, record: getHealthRecord() };
}

export function saveProfile(values) {
  return commit({ ...getHealthRecord(), profile: tidy(PROFILE_FIELDS, values) });
}

export function saveItem(sectionKey, values, id) {
  const section = getSection(sectionKey);
  const record = getHealthRecord();
  const item = { id: id || 'hr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), ...tidy(section.fields, values) };
  const list = record[sectionKey];
  record[sectionKey] = list.some(x => x.id === id) ? list.map(x => (x.id === id ? item : x)) : [...list, item];
  return commit(record);
}

export function deleteItem(sectionKey, id) {
  const record = getHealthRecord();
  record[sectionKey] = record[sectionKey].filter(x => x.id !== id);
  return commit(record);
}

export function recordCount(record = getHealthRecord()) {
  return RECORD_SECTIONS.reduce((n, s) => n + record[s.key].length, 0) + (Object.keys(record.profile).length ? 1 : 0);
}

// '2019', '2019-04' or '2019-04-12' in the reader's format.
export function formatWhen(v) {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(v || '');
  if (!m) return v || '';
  if (!m[2]) return m[1];
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3] || 1));
  return d.toLocaleDateString(undefined, m[3] ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', year: 'numeric' });
}

export const fieldText = (field, value) => (field.type === 'when' || field.type === 'date' ? formatWhen(value) : value);

// One line of detail under an item's title, e.g. "15 mg weekly · Started: 2019 · Side effect".
export function itemDetails(section, item) {
  if (section.key === 'labs') {
    return [[item.value, item.unit].filter(Boolean).join(' '), item.range && `normal ${item.range}`, formatWhen(item.date), item.notes].filter(Boolean);
  }
  return section.fields.slice(1).filter(f => item[f.name]).map(f => {
    const text = fieldText(f, item[f.name]);
    return f.type === 'select' || ['reaction', 'dose', 'relative'].includes(f.name) ? text : `${f.label}: ${text}`;
  });
}

// Plain lines for the text and PDF summaries: [{ title, items: ['...'] }]
export function historyLines(record = getHealthRecord(), keys = ['conditions', 'allergies', 'pastMeds', 'surgeries', 'vaccines', 'labs', 'family']) {
  return keys.map(getSection).filter(s => record[s.key].length).map(s => ({
    title: s.title,
    items: sortedItems(record, s).map(it => [it.name, ...itemDetails(s, it)].join(' - ')),
  }));
}
