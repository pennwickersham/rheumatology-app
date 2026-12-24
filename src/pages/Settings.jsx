import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DataExport from '../components/DataExport';
import { TEXT_SIZES, getTextSize, setTextSize } from '../utils/textSize';
import {
  checkinReminderSupported, getCheckinReminder, enableCheckinReminder, disableCheckinReminder,
} from '../utils/checkinReminder';

export default function Settings() {
  const navigate = useNavigate();
  const [size, setSize] = useState(() => getTextSize());
  const [reminder, setReminder] = useState(() => getCheckinReminder());
  const [reminderMsg, setReminderMsg] = useState('');
  const [reminderBusy, setReminderBusy] = useState(false);
  const canRemind = checkinReminderSupported();

  const applyReminder = async (enabled, time) => {
    setReminderBusy(true);
    setReminderMsg('');
    const r = enabled ? await enableCheckinReminder(time) : await disableCheckinReminder();
    setReminder(getCheckinReminder());
    if (!r.ok) setReminderMsg(r.reason);
    else setReminderMsg(enabled ? `Daily reminder set for ${formatTime(time)}.` : 'Daily reminder turned off.');
    setReminderBusy(false);
  };

  const onReminderToggle = () => {
    if (!canRemind || reminderBusy) return;
    applyReminder(!reminder.enabled, reminder.time);
  };

  const onReminderTime = (e) => {
    const time = e.target.value;
    if (!time) return;
    if (reminder.enabled) applyReminder(true, time);
    else setReminder(prev => ({ ...prev, time }));
  };

  const onSize = (key) => {
    setTextSize(key);
    setSize(key);
  };

  return (
    <div className="page-enter" style={{ paddingBottom: 'var(--space-3xl)' }}>
      <div className="section-header">
        <h1 className="section-header__title" style={{ fontSize: 'var(--font-3xl)' }}>Settings</h1>
      </div>

      <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block', marginBottom: 'var(--space-lg)' }}>
        <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: 'var(--space-sm)' }}>My Medications</h2>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)' }}>
          Keep a list of what you take, set daily reminders, and check interactions in one tap.
        </p>
        <button className="btn" onClick={() => navigate('/my-medications')}>Open My Medications</button>
      </div>

      <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block', marginBottom: 'var(--space-lg)' }}>
        <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: 'var(--space-sm)' }}>My Health Record</h2>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)' }}>
          Conditions, allergies, past medicines, surgeries, vaccines, lab values and your care team.
        </p>
        <button className="btn" onClick={() => navigate('/health-record')}>Open My Health Record</button>
      </div>

      <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block', marginBottom: 'var(--space-lg)' }}>
        <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: 'var(--space-sm)' }}>Text size</h2>
        <div role="radiogroup" aria-label="Text size" style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
          {Object.entries(TEXT_SIZES).map(([key, cfg]) => (
            <button
              key={key}
              role="radio"
              aria-checked={size === key}
              className={size === key ? 'btn' : 'btn btn--outline'}
              onClick={() => onSize(key)}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block', marginBottom: 'var(--space-lg)' }}>
        <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: 'var(--space-sm)' }}>Daily check-in reminder</h2>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 'var(--space-md)' }}>
          Get one notification a day to log your symptoms in the tracker. Tap it to open the tracker.
        </p>
        <div
          className="checkbox-wrapper"
          onClick={onReminderToggle}
          style={{ marginBottom: 'var(--space-md)', opacity: canRemind ? 1 : 0.5, cursor: canRemind ? 'pointer' : 'default' }}
        >
          <span id="checkin-toggle-label" style={{ fontWeight: 600, fontSize: 'var(--font-sm)' }}>Remind me every day</span>
          <input
            type="checkbox"
            role="switch"
            aria-labelledby="checkin-toggle-label"
            checked={reminder.enabled}
            disabled={!canRemind || reminderBusy}
            onChange={() => {}} // Handled by wrapper
            className="checkbox-input"
          />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-md)', fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>
          Reminder time
          <input
            type="time"
            value={reminder.time}
            onChange={onReminderTime}
            disabled={!canRemind || reminderBusy}
            className="input-field"
            style={{ width: 'auto', colorScheme: 'dark' }}
          />
        </label>
        {!canRemind && (
          <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: 'var(--space-md)' }}>Daily reminders are available in the installed app.</p>
        )}
        {reminderMsg && <p role="status" style={{ fontSize: 'var(--font-sm)', marginTop: 'var(--space-md)', color: 'var(--text-secondary)' }}>{reminderMsg}</p>}
      </div>

      <DataExport />
    </div>
  );
}

function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
