import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { medications, drugClasses, getMedicationById, getMedicationsByClass, searchMedications, getDrugClassById, getRecentlyUpdated, isPhysicianReviewed } from '../data/medications';
import { getDrugDetails } from '../api/fda';
import { formatSectionTitle, getSectionPriority } from '../utils/formatFda';
import { Icon } from '../components/Icons';
import { getMonitoring, CONTENT_LAST_REVIEWED } from '../data/monitoring';
import { isInMyMeds, addMyMed, removeMyMed } from '../utils/myMeds';

// openFDA effective_time is YYYYMMDD — format for citation display
function formatLabelDate(raw) {
  if (!raw || !/^\d{8}$/.test(raw)) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = parseInt(raw.slice(4, 6), 10);
  return `${months[m - 1] || ''} ${parseInt(raw.slice(6, 8), 10)}, ${raw.slice(0, 4)}`;
}

const monthLabel = ym => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
};

export default function Medications() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [activeClass, setActiveClass] = useState(searchParams.get('class') || 'all');
  const [selectedMed, setSelectedMed] = useState(null);
  const [fdaData, setFdaData] = useState(null);
  const [loadingFda, setLoadingFda] = useState(false);
  const [expandedSections, setExpandedSections] = useState({});

  const [myMedsTick, setMyMedsTick] = useState(0);

  const loadFdaData = useCallback(async (med) => {
    setLoadingFda(true);
    try {
      const data = await getDrugDetails(med.fdaSearchTerm);
      setFdaData(data);
    } catch (e) {
      console.error('FDA data load error:', e);
    }
    setLoadingFda(false);
  }, []);

  useEffect(() => {
    if (id) {
      const med = getMedicationById(id);
      if (med) {
        setSelectedMed(med);
        setFdaData(null);
        loadFdaData(med);
      }
    } else {
      setSelectedMed(null);
      setFdaData(null);
    }
  }, [id, loadFdaData]);

  const toggleSection = (key) => {
    const opening = !expandedSections[key];
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
    // When opening a section, align its header to the top of the scroll
    // area so the reader starts at the beginning of the text.
    if (opening) {
      requestAnimationFrame(() => {
        const el = document.getElementById(`fda-section-${key}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  // Filter medications
  let filtered = search ? searchMedications(search) : medications;
  if (activeClass !== 'all' && !search) {
    filtered = getMedicationsByClass(activeClass);
  }

  // Detail view
  if (selectedMed) {
    const drugClass = getDrugClassById(selectedMed.drugClass);
    const sectionOrder = getSectionPriority();

    return (
      <div className="page-enter" style={{ paddingBottom: 'var(--space-3xl)' }}>
        <button className="back-btn" onClick={() => navigate('/medications')}>
          <Icon name="arrow-left" size={16} />
          Back to Medications
        </button>

        <div className="glass-morphism" style={{
          padding: 'var(--space-xl) var(--space-lg)',
          borderRadius: 'var(--radius-2xl)',
          marginBottom: 'var(--space-xl)',
          border: '1px solid var(--border-light)',
          background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.05) 0%, rgba(139, 92, 246, 0.05) 100%)'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-lg)',
          }}>
            <div className="flex-center" style={{ 
              width: '64px', 
              height: '64px', 
              borderRadius: 'var(--radius-xl)',
              background: 'var(--bg-glass)',
              color: 'var(--accent-primary)',
              boxShadow: 'var(--shadow-glow)'
            }}>
              <Icon name={selectedMed.icon} size={32} />
            </div>
            <div>
              <h1 style={{ fontSize: 'var(--font-2xl)', fontWeight: 800, lineHeight: 1.2 }}>{selectedMed.genericName}</h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-sm)', marginTop: '4px' }}>
                {selectedMed.brandNames.join(', ')}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)', flexWrap: 'wrap' }}>
            <span className="badge glass" style={{ color: 'var(--accent-primary)' }}>
              <Icon name="info" size={12} />
              {drugClass?.name}
            </span>
            {(() => {
              void myMedsTick;
              const mine = isInMyMeds(selectedMed.id);
              return (
                <button
                  className="badge glass"
                  style={{ cursor: 'pointer', color: mine ? 'var(--success, #10b981)' : 'var(--text-secondary)' }}
                  onClick={() => { mine ? removeMyMed(selectedMed.id) : addMyMed(selectedMed.id); setMyMedsTick(t => t + 1); }}
                >
                  {mine ? '✓ In My Medications' : '+ Add to My Medications'}
                </button>
              );
            })()}
          </div>
        </div>

        {selectedMed.alert && (
          <div role="alert" className="card" style={{ display: 'block', padding: 'var(--space-lg)', marginBottom: 'var(--space-xl)', border: '1px solid var(--danger)', background: 'rgba(244, 63, 94, 0.08)' }}>
            <strong style={{ color: 'var(--danger)', display: 'block', marginBottom: '4px' }}>Safety notice</strong>
            <p style={{ fontSize: 'var(--font-sm)', lineHeight: 1.6 }}>{selectedMed.alert}</p>
          </div>
        )}

        {(selectedMed.uses || selectedMed.whatsNew) && (
          <div className="card glass-morphism" style={{ display: 'block', padding: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }}>
            {selectedMed.uses && (
              <>
                <h2 style={{ fontSize: 'var(--font-base)', marginBottom: 'var(--space-sm)' }}>FDA-approved rheumatology uses</h2>
                <ul style={{ margin: 0, paddingLeft: '20px', fontSize: 'var(--font-sm)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  {selectedMed.uses.map(u => <li key={u}>{u}</li>)}
                </ul>
              </>
            )}
            {selectedMed.whatsNew && (
              <p style={{ fontSize: 'var(--font-sm)', lineHeight: 1.6, color: 'var(--text-secondary)', marginTop: selectedMed.uses ? 'var(--space-md)' : 0 }}>
                <strong style={{ color: 'var(--accent-primary)' }}>New, {monthLabel(selectedMed.whatsNew.date)}:</strong> {selectedMed.whatsNew.text}
              </p>
            )}
          </div>
        )}

        {/* Side Effects */}
        <div className="section-header stagger-item">
          <h2 className="section-header__title" style={{ fontSize: 'var(--font-lg)' }}>Safety Profile</h2>
        </div>

        <div className="card glass-morphism stagger-item" style={{ marginBottom: 'var(--space-2xl)', padding: 'var(--space-xl)' }}>
          <div style={{ marginBottom: 'var(--space-xl)' }}>
            <h4 style={{ 
              fontSize: 'var(--font-xs)', 
              fontWeight: 700, 
              textTransform: 'uppercase', 
              letterSpacing: '0.05em',
              color: 'var(--warning)', 
              marginBottom: 'var(--space-md)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Icon name="zap" size={14} />
              Common Side Effects
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
              {selectedMed.commonSideEffects.map(se => (
                <span key={se} className="badge" style={{ 
                  padding: '8px 14px', 
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(245, 158, 11, 0.08)',
                  color: 'var(--warning)',
                  border: '1px solid rgba(245, 158, 11, 0.15)',
                  fontSize: 'var(--font-xs)'
                }}>{se}</span>
              ))}
            </div>
          </div>

          <div>
            <h4 style={{ 
              fontSize: 'var(--font-xs)', 
              fontWeight: 700, 
              textTransform: 'uppercase', 
              letterSpacing: '0.05em',
              color: 'var(--danger)', 
              marginBottom: 'var(--space-md)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Icon name="alert-triangle" size={14} />
              Serious Side Effects
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
              {selectedMed.seriousSideEffects.map(se => (
                <span key={se} className="badge" style={{ 
                  padding: '8px 14px', 
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(244, 63, 94, 0.08)',
                  color: 'var(--danger)',
                  border: '1px solid rgba(244, 63, 94, 0.15)',
                  fontSize: 'var(--font-xs)'
                }}>{se}</span>
              ))}
            </div>
          </div>

          <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: 'var(--space-lg)', lineHeight: 1.5 }}>
            Source: FDA Prescribing Information for {selectedMed.genericName} (see Sources &amp; References below). {isPhysicianReviewed(selectedMed) ? 'Physician-reviewed summary.' : 'Summarized from the FDA label, December 2026.'}
          </p>
        </div>

        {/* Monitoring checklist */}
        <div className="section-header stagger-item">
          <h2 className="section-header__title" style={{ fontSize: 'var(--font-lg)' }}>Typical Monitoring</h2>
          <p className="section-header__subtitle">General checklist — your doctor sets your personal schedule</p>
        </div>
        <div className="card glass-morphism stagger-item" style={{ marginBottom: 'var(--space-2xl)', padding: 'var(--space-lg)', display: 'block' }}>
          <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', fontSize: 'var(--font-sm)', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
            {getMonitoring(selectedMed).map(item => <li key={item}>{item}</li>)}
          </ul>
          <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: 'var(--space-md)' }}>
            {isPhysicianReviewed(selectedMed) ? `Content last reviewed ${CONTENT_LAST_REVIEWED}.` : 'Summarized from the FDA label, December 2026.'}
          </p>
        </div>

        {/* FDA Package Insert Data */}
        <div className="section-header stagger-item">
          <h2 className="section-header__title" style={{ fontSize: 'var(--font-lg)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="clipboard" size={20} color="var(--accent-primary)" />
            FDA Package Insert
          </h2>
          <p className="section-header__subtitle">Official prescribing information for patients</p>
        </div>

        {loadingFda ? (
          <div className="loading-container">
            <div className="spinner" />
            <span>Connecting to FDA database...</span>
          </div>
        ) : fdaData ? (
          <div className="stagger-item">
            <div className="glass flex-between" style={{
              padding: 'var(--space-md) var(--space-lg)',
              borderRadius: 'var(--radius-lg)',
              marginBottom: 'var(--space-lg)',
              fontSize: 'var(--font-xs)',
              color: 'var(--text-muted)',
            }}>
              <span>Manufacturer: <strong style={{ color: 'var(--text-secondary)' }}>{fdaData.manufacturer}</strong></span>
              {fdaData.applicationNumber && <span>NDA: <strong style={{ color: 'var(--text-secondary)' }}>{fdaData.applicationNumber}</strong></span>}
            </div>

            <div style={{ borderRadius: 'var(--radius-xl)' }}>
              {sectionOrder.map(key => {
                const content = fdaData[key];
                if (!content) return null;
                const title = formatSectionTitle(key);
                const isWarning = key === 'boxedWarning';
                const isExpanded = expandedSections[key];

                return (
                  <div
                    key={key}
                    id={`fda-section-${key}`}
                    className={`expandable ${isExpanded ? 'open' : ''} ${isWarning ? 'fda-section--warning' : ''}`}
                    style={{ 
                      scrollMarginTop: 'var(--space-md)',
                      marginBottom: isWarning ? 'var(--space-md)' : 0, 
                      marginTop: isWarning ? 'var(--space-md)' : 0,
                      borderRadius: isWarning ? 'var(--radius-md)' : 0,
                      borderBottom: isWarning ? undefined : (isExpanded || key === sectionOrder[sectionOrder.length - 1] ? 'none' : '1px solid var(--border)'),
                      borderTop: 'none',
                      borderLeft: 'none',
                      borderRight: 'none',
                      background: isWarning ? undefined : 'transparent',
                      padding: isWarning ? '0' : 0
                    }}
                  >
                    <button
                      className="expandable__header"
                      onClick={() => toggleSection(key)}
                      style={{ padding: isWarning ? undefined : 'var(--space-lg) 0' }}
                    >
                      <span className="fda-section__title" style={{ padding: 0 }}>
                        {title}
                      </span>
                      <Icon 
                        name="chevron-down" 
                        size={16} 
                        className="expandable__chevron" 
                      />
                    </button>
                    {isExpanded && (
                      <div className="expandable__body fda-section__content" style={{ padding: isWarning ? undefined : '0 0 var(--space-lg) 0', animation: 'fadeIn 0.3s ease' }}>
                        {content}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Sources & References */}
            <div className="section-header" style={{ marginTop: 'var(--space-2xl)' }}>
              <h2 className="section-header__title" style={{ fontSize: 'var(--font-lg)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="clipboard" size={20} color="var(--accent-primary)" />
                Sources &amp; References
              </h2>
              <p className="section-header__subtitle">Where this information comes from</p>
            </div>
            <div className="card glass-morphism" style={{ padding: 'var(--space-lg)', display: 'block' }}>
              <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                <li style={{ fontSize: 'var(--font-sm)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    FDA Prescribing Information — {selectedMed.genericName}
                  </strong>
                  <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {fdaData.manufacturer}
                    {formatLabelDate(fdaData.lastUpdated) ? ` · Label effective ${formatLabelDate(fdaData.lastUpdated)}` : ''}
                    {fdaData.applicationNumber ? ` · ${fdaData.applicationNumber}` : ''}
                  </div>
                  <a
                    href={fdaData.setId
                      ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${fdaData.setId}`
                      : `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(selectedMed.genericName)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'none', fontSize: 'var(--font-xs)' }}
                  >
                    View official label on DailyMed (NIH) <Icon name="external-link" size={12} />
                  </a>
                </li>
                <li style={{ fontSize: 'var(--font-sm)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>openFDA Drug Label API</strong>
                  <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginTop: '2px' }}>
                    U.S. Food and Drug Administration — label text above is retrieved live from FDA-published labeling
                  </div>
                  <a
                    href="https://open.fda.gov/apis/drug/label/"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'none', fontSize: 'var(--font-xs)' }}
                  >
                    open.fda.gov <Icon name="external-link" size={12} />
                  </a>
                </li>
              </ol>
            </div>

            <div className="disclaimer" style={{ marginTop: 'var(--space-lg)' }}>
              <div className="disclaimer__icon">
                <Icon name="info" size={20} color="var(--text-muted)" />
              </div>
              <div>
                The Safety Profile summary above is derived from FDA prescribing information{isPhysicianReviewed(selectedMed) ? ' and reviewed by a board-certified rheumatologist' : ''}. Full label text is sourced live from the FDA openFDA Drug Label API. This information is provided for educational purposes only. Always consult with your healthcare provider or pharmacist before making medical decisions.
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-state stagger-item">
            <div className="empty-state__icon">
              <Icon name="clipboard" size={48} />
            </div>
            <div className="empty-state__text">
              The full FDA label could not be loaded. This can happen if you are offline, or if a newly approved drug has not yet appeared in the openFDA database.
            </div>
            <button className="btn btn--outline mt-lg" onClick={() => loadFdaData(selectedMed)}>
              Try Again
            </button>
            <a
              className="btn btn--outline mt-lg"
              href={`https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(selectedMed.brandNames[0] || selectedMed.genericName)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
            >
              Search DailyMed (NIH) <Icon name="external-link" size={12} />
            </a>
          </div>
        )}
      </div>
    );
  }

  // List view
  return (
    <div className="page-enter" style={{ paddingBottom: 'var(--space-3xl)' }}>
      <div className="section-header">
        <h1 className="section-header__title" style={{ fontSize: 'var(--font-3xl)' }}>Medications</h1>
        <p className="section-header__subtitle">FDA prescribing information and safety data</p>
      </div>

      <div className="search-bar stagger-item">
        <span className="search-bar__icon">
          <Icon name="search" size={18} />
        </span>
        <input
          className="search-bar__input"
          type="text"
          placeholder="Search by generic or brand name..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {!search && (
        <div className="pill-tabs stagger-item" style={{ marginBottom: 'var(--space-lg)' }}>
          <button
            className={`pill-tab ${activeClass === 'all' ? 'active' : ''}`}
            onClick={() => setActiveClass('all')}
            style={{ padding: '10px 20px' }}
          >
            All Drugs
          </button>
          {drugClasses.map(cls => (
            <button
              key={cls.id}
              className={`pill-tab ${activeClass === cls.id ? 'active' : ''}`}
              onClick={() => setActiveClass(cls.id)}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px' }}
            >
              <Icon name={cls.icon} size={16} /> 
              <span>{cls.name}</span>
            </button>
          ))}
        </div>
      )}

      {!search && activeClass === 'all' && (
        <div className="card glass-morphism" style={{ display: 'block', padding: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
          <h2 style={{ fontSize: 'var(--font-lg)', marginBottom: '2px' }}>New in rheumatology</h2>
          <p style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)', marginBottom: 'var(--space-sm)' }}>Recent FDA approvals and new uses</p>
          {getRecentlyUpdated().map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => navigate(`/medications/${m.id}`)}
              style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: '1px solid var(--border)', padding: '10px 0', cursor: 'pointer', color: 'inherit', font: 'inherit' }}
            >
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: 'var(--font-sm)', fontWeight: 700, color: 'var(--text-primary)' }}>
                <span>{m.genericName} ({m.brandNames[0]})</span>
                <span style={{ color: 'var(--accent-primary)', whiteSpace: 'nowrap', fontWeight: 600 }}>{monthLabel(m.whatsNew.date)}</span>
              </span>
              <span style={{ display: 'block', fontSize: 'var(--font-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '2px' }}>{m.whatsNew.text}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid-1">
        {filtered.map((med) => {
          const cls = getDrugClassById(med.drugClass);
          return (
            <div
              key={med.id}
              className="card card--compact stagger-item"
              onClick={() => navigate(`/medications/${med.id}`)}
              style={{ padding: 'var(--space-lg)' }}
            >
              <div className="flex-center" style={{ 
                width: '48px', 
                height: '48px', 
                borderRadius: 'var(--radius-lg)',
                background: 'rgba(14, 165, 233, 0.1)',
                color: 'var(--accent-primary)',
                flexShrink: 0
              }}>
                <Icon name={med.icon} size={28} />
              </div>
              <div className="card__content">
                <div className="card__title" style={{ fontSize: 'var(--font-lg)' }}>{med.genericName}</div>
                <div className="card__subtitle" style={{ fontSize: 'var(--font-xs)', marginTop: '4px' }}>
                  {med.brandNames.join(', ')} • <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{cls?.name}</span>
                </div>
              </div>
              <Icon name="chevron-right" size={20} className="card__arrow" />
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="empty-state stagger-item">
          <div className="empty-state__icon">
            <Icon name="search" size={48} />
          </div>
          <div className="empty-state__text">No medications found matching "{search}"</div>
          <button className="btn btn--outline mt-lg" onClick={() => setSearch('')}>
            Clear Search
          </button>
        </div>
      )}
    </div>
  );
}
