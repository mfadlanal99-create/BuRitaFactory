import { CheckSquare, Eye, RotateCcw, X } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { FIVE_S_CONFIG } from '../config/fiveS';
import { useBakeryStore } from '../store';
import { formatNumberId } from './format';

const PILLARS = ['Seiri', 'Seiton', 'Seiso', 'Seiketsu', 'Shitsuke'] as const;

export function Audit5SModal() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const auditScores = useBakeryStore((s) => s.auditScores);
  const setAuditScore = useBakeryStore((s) => s.setAuditScore);
  const resetAuditScores = useBakeryStore((s) => s.resetAuditScores);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const flyToCamera = useBakeryStore((s) => s.flyToCamera);

  if (activeModal !== 'audit5s') return null;

  const areas = FIVE_S_CONFIG.auditAreas;

  // Overall score
  const allCriteria = areas.flatMap((a) => a.criteria);
  const totalScore = allCriteria.reduce((acc, c) => acc + (auditScores[c.id] ?? 0), 0);
  const maxScore = allCriteria.length * 4;
  const totalPct = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;

  // Radar per 5S pillar
  const radarData = PILLARS.map((pillar) => {
    const items = allCriteria.filter((c) => c.pillar === pillar);
    const sum = items.reduce((acc, c) => acc + (auditScores[c.id] ?? 0), 0);
    const pct = items.length > 0 ? (sum / (items.length * 4)) * 100 : 0;
    return { pillar, skor: Math.round(pct) };
  });

  // Area scores
  const areaStats = areas.map((area) => {
    const sum = area.criteria.reduce((acc, c) => acc + (auditScores[c.id] ?? 0), 0);
    const pct = (sum / (area.criteria.length * 4)) * 100;
    const hasAny = area.criteria.some((c) => auditScores[c.id] !== undefined);
    return { area, sum, max: area.criteria.length * 4, pct, hasAny };
  });

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(960px, 96vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckSquare size={16} color="#0f4c81" />
            <span style={{ fontSize: 14 }}>Checklist Audit 5S (Tersimpan Otomatis)</span>
            <span
              className={`badge tabular-nums ${
                totalPct >= 80 ? 'badge-ok' : totalPct >= 70 ? 'badge-warn' : 'badge-danger'
              }`}
            >
              Skor Total: {formatNumberId(totalPct, 0)}% ({totalScore}/{maxScore})
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={resetAuditScores}>
              <RotateCcw size={12} />
              Reset Nilai
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setActiveModal('none')}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div
          className="panel-body"
          style={{
            padding: 16,
            display: 'grid',
            gridTemplateColumns: '290px 1fr',
            gap: 16,
            alignItems: 'start',
          }}
        >
          {/* Left summary + Radar Chart */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                padding: 10,
                borderRadius: 10,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                Radar Skor per Pilar 5S (%)
              </div>
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="72%">
                    <PolarGrid stroke="#cbd5e1" />
                    <PolarAngleAxis dataKey="pillar" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                    <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 9, fill: '#64748b' }} />
                    <Tooltip formatter={(val) => [`${val}%`, 'Skor']} />
                    <Radar
                      name="Skor 5S"
                      dataKey="skor"
                      stroke="#0f4c81"
                      fill="#0f4c81"
                      fillOpacity={0.28}
                      isAnimationActive={false}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Area quick summary */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                Ringkasan per Area (Target ≥ 70%)
              </div>
              {areaStats.map(({ area, pct, sum, max, hasAny }) => {
                const isLow = hasAny && pct < 70;
                return (
                  <div
                    key={area.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      padding: '6px 8px',
                      borderRadius: 6,
                      border: `1px solid ${isLow ? '#fb923c' : '#e2e8f0'}`,
                      background: isLow ? '#fff7ed' : '#ffffff',
                      fontSize: 11.5,
                    }}
                  >
                    <span style={{ fontWeight: 600, color: isLow ? '#9a3412' : '#0f172a' }}>
                      {area.name}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span
                        className="tabular-nums"
                        style={{
                          fontWeight: 700,
                          color: !hasAny ? '#64748b' : pct < 70 ? '#c2410c' : '#047857',
                        }}
                      >
                        {formatNumberId(pct, 0)}% ({sum}/{max})
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 22, height: 22 }}
                        title="Fokus kamera ke area ini"
                        onClick={() => {
                          flyToCamera(area.cameraPosition, area.cameraTarget);
                          setActiveModal('none');
                        }}
                      >
                        <Eye size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right checklist cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {areaStats.map(({ area, pct, hasAny }) => {
              const isLow = hasAny && pct < 70;
              return (
                <div
                  key={area.id}
                  style={{
                    borderRadius: 8,
                    border: `1px solid ${isLow ? '#fb923c' : '#e2e8f0'}`,
                    background: isLow ? '#fff7ed' : '#ffffff',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '7px 11px',
                      background: isLow ? '#ffedd5' : '#f8fafc',
                      borderBottom: `1px solid ${isLow ? '#fed7aa' : '#e2e8f0'}`,
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: 12.5, color: isLow ? '#9a3412' : '#0f172a' }}>
                      {area.name}
                    </span>
                    <span
                      className={`badge tabular-nums ${
                        !hasAny ? 'badge-neutral' : pct < 70 ? 'badge-warn' : 'badge-ok'
                      }`}
                    >
                      {formatNumberId(pct, 0)}% {isLow ? '· Di Bawah Standar' : ''}
                    </span>
                  </div>

                  <div style={{ padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {area.criteria.map((crit) => {
                      const val = auditScores[crit.id];
                      return (
                        <div
                          key={crit.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '4px 0',
                            borderBottom: '1px solid #f1f5f9',
                            fontSize: 11.5,
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <span className="badge badge-neutral" style={{ fontSize: 9.5, marginRight: 6 }}>
                              {crit.pillar}
                            </span>
                            <span style={{ color: '#334155' }}>{crit.text}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                            {[0, 1, 2, 3, 4].map((score) => (
                              <button
                                key={score}
                                type="button"
                                onClick={() => setAuditScore(crit.id, score)}
                                style={{
                                  width: 24,
                                  height: 24,
                                  borderRadius: 5,
                                  border: `1px solid ${val === score ? '#0f4c81' : '#cbd5e1'}`,
                                  background: val === score ? '#0f4c81' : '#ffffff',
                                  color: val === score ? '#ffffff' : '#334155',
                                  fontWeight: 700,
                                  fontSize: 11,
                                  cursor: 'pointer',
                                }}
                              >
                                {score}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
