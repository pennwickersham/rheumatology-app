/* =====================================================================
   RheumCompanion - Health record PDF
   A readable copy of My Health Record plus current medicines, for a new
   doctor, an emergency visit or the patient's own files. Built on the
   device with jsPDF, sharing the layout helpers in appointmentPdf.js.
   ===================================================================== */
import { jsPDF } from 'jspdf';
import { sharePdf } from './flowsheet';
import { makeWriter, drawHeader, drawFooter } from './appointmentPdf';
import { getMyMeds } from './myMeds';
import { getMedicationById } from '../data/medications';
import { describeSchedule, todayKey } from './medSchedule';
import {
  PROFILE_FIELDS, RECORD_SECTIONS, getHealthRecord, sortedItems, itemDetails, fieldText, formatWhen,
} from './healthRecord';

export const currentMedLines = () => getMyMeds().map(m => [
  getMedicationById(m.id)?.genericName || m.name || m.id,
  m.dose, describeSchedule(m), m.start && `Started: ${formatWhen(m.start)}`,
  m.hold && `ON HOLD since ${formatWhen(m.hold.since)}`,
].filter(Boolean).join(' - '));

export function buildHealthRecordPdf({ includePrivate = false } = {}) {
  const record = getHealthRecord();
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const w = makeWriter(doc);
  drawHeader(doc, w, 'My Health Record');

  const profile = PROFILE_FIELDS.filter(f => record.profile[f.name]);
  if (profile.length) {
    w.heading('About me');
    for (const f of profile) w.para(`${f.label}: ${fieldText(f, record.profile[f.name])}`, { gap: 1 });
    w.y += 4;
  }

  const section = s => {
    const items = sortedItems(record, s);
    if (!items.length && s.key !== 'allergies') return;
    w.heading(s.title);
    if (!items.length) w.muted('None entered. This does not mean there are no allergies.');
    for (const it of items) {
      w.para(it.name, { bold: true, gap: 0 });
      const details = itemDetails(s, it).join(' \u00B7 ');
      if (details) w.para(details, { size: 9, indent: 10, gap: 4 });
      else w.y += 3;
    }
  };

  section(RECORD_SECTIONS.find(s => s.key === 'allergies'));
  w.heading('Current medicines');
  const meds = currentMedLines();
  if (meds.length) meds.forEach(m => w.para('\u00B7 ' + m, { gap: 1 }));
  else w.muted('None listed in My Medications.');
  RECORD_SECTIONS.filter(s => s.key !== 'allergies' && (includePrivate || !s.private)).forEach(section);

  drawFooter(doc);
  return doc;
}

export async function exportHealthRecordPdf(options) {
  await sharePdf(buildHealthRecordPdf(options), `RheumCompanion-Health-Record-${todayKey()}.pdf`, {
    title: 'My health record',
    text: 'My health record from RheumCompanion.',
    dialogTitle: 'Save or send your health record',
  });
}
