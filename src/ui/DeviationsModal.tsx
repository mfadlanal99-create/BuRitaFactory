import { AlertTriangle, CheckCircle2, Flame, ShieldAlert, Snowflake, Waves, X } from 'lucide-react';
import { useBakeryStore } from '../store';
import type { DeviationType } from '../types';
import { formatSimClock } from './format';

const DEVIATION_TRIGGERS: {
  type: DeviationType;
  label: string;
  ccp: string;
  desc: string;
  icon: typeof Flame;
  color: string;
}[] = [
  {
    type: 'oven_temp_drop',
    label: 'Suhu Oven Turun',
    ccp: 'CCP-1 · R10',
    desc: 'Suhu inti roti turun di bawah 92 °C → Jidoka stop & hold produk.',
    icon: Flame,
    color: '#ea580c',
  },
  {
    type: 'steam_pressure_drop',
    label: 'Tekanan Steam Turun',
    ccp: 'CCP-1b · B7',
    desc: 'Suhu inti bakpao turun di bawah 85 °C akibat boiler/steam trap.',
    icon: Waves,
    color: '#0284c7',
  },
  {
    type: 'metal_contamination',
    label: 'Kontaminasi Logam',
    ccp: 'CCP-3 · R15/B10',
    desc: 'Serpihan logam terdeteksi → reject arm & hold sejak cek OK terakhir.',
    icon: ShieldAlert,
    color: '#dc2626',
  },
  {
    type: 'filling_cooling_fail',
    label: 'Gagal Cooling Filling',
    ccp: 'CCP-2b · F3',
    desc: 'Blast chiller gagal menurunkan 60→21 °C ≤ 2 jam → hold batch isi.',
    icon: Snowflake,
    color: '#2563eb',
  },
];

export function DeviationsModal() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const activeDeviations = useBakeryStore((s) => s.activeDeviations);
  const deviationLog = useBakeryStore((s) => s.deviationLog);
  const requestDeviation = useBakeryStore((s) => s.requestDeviation);
  const resolveDeviation = useBakeryStore((s) => s.resolveDeviation);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);

  if (activeModal !== 'deviations') return null;

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(900px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} color="#dc2626" />
            <span style={{ fontSize: 14 }}>Simulasi Deviasi CCP &amp; Log Andon</span>
            {activeDeviations.length > 0 && (
              <span className="badge badge-danger">{activeDeviations.length} Aktif</span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setActiveModal('none')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="panel-body" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* 4 trigger buttons */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 7 }}>
              Picu Simulasi Deviasi HACCP
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {DEVIATION_TRIGGERS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.type}
                    type="button"
                    className="btn"
                    onClick={() => requestDeviation(item.type)}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'left',
                      whiteSpace: 'normal',
                      padding: '10px 10px',
                      gap: 5,
                      borderColor: '#e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                      <Icon size={15} color={item.color} />
                      <span className="badge badge-neutral" style={{ fontSize: 9.5, padding: '1px 5px' }}>
                        {item.ccp}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 12, color: '#0f172a' }}>{item.label}</div>
                    <div style={{ fontSize: 10.5, color: '#475569', lineHeight: 1.35 }}>{item.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active deviations */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
              Deviasi Aktif ({activeDeviations.length})
            </div>
            {activeDeviations.length === 0 ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 8,
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  color: '#047857',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={15} />
                <span>Tidak ada deviasi CCP aktif. Seluruh batas kritis dalam kondisi terkendali.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {activeDeviations.map((dev) => (
                  <div
                    key={dev.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="badge badge-danger" style={{ whiteSpace: 'nowrap' }}>
                          {dev.ccpId}
                        </span>
                        <span style={{ fontWeight: 700, color: '#991b1b', fontSize: 12.5 }}>
                          {dev.title}
                        </span>
                        <span className="tabular-nums" style={{ fontSize: 11, color: '#b91c1c' }}>
                          ({dev.valueText} · batas: {dev.limitText})
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#7f1d1d', marginTop: 3 }}>
                        Stasiun: <strong>{dev.stationId}</strong> · Mulai:{' '}
                        <span className="tabular-nums">{formatSimClock(dev.startedAtSec)}</span> ·
                        Piece di-hold: <strong className="tabular-nums">{dev.heldCount}</strong>
                      </div>
                      <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                        Tindakan: {dev.correctiveAction}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => resolveDeviation(dev.id)}
                      style={{ flexShrink: 0, fontWeight: 600 }}
                    >
                      <CheckCircle2 size={13} />
                      Selesaikan Deviasi
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Full deviation log table */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
              Riwayat Log Deviasi ({deviationLog.length})
            </div>
            <div style={{ maxHeight: 230, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>CCP</th>
                    <th>Kejadian &amp; Nilai</th>
                    <th style={{ textAlign: 'right' }}>Hold</th>
                    <th>Tindakan Koreksi</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deviationLog.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: 16 }}>
                        Belum ada catatan deviasi pada sesi ini.
                      </td>
                    </tr>
                  ) : (
                    [...deviationLog].reverse().map((dev) => (
                      <tr key={dev.id}>
                        <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                          {formatSimClock(dev.startedAtSec)}
                        </td>
                        <td>
                          <span className="badge badge-neutral" style={{ whiteSpace: 'nowrap' }}>
                            {dev.ccpId}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{dev.title}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            {dev.valueText} (batas {dev.limitText})
                          </div>
                        </td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                          {dev.heldCount}
                        </td>
                        <td style={{ fontSize: 11.5, color: '#334155' }}>{dev.correctiveAction}</td>
                        <td>
                          <span className={`badge ${dev.active ? 'badge-danger' : 'badge-ok'}`}>
                            {dev.active ? 'Aktif' : 'Selesai'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
