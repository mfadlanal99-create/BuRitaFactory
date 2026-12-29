import { AlertTriangle, CheckCircle2, GitCompareArrows, X } from 'lucide-react';
import { runGmpCrossCheck } from '../sim/gmpCheck';
import { useBakeryStore } from '../store';
import { formatNumberId } from './format';

export function GmpCheckModal() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const gmpCheckResult = useBakeryStore((s) => s.gmpCheckResult);
  const setGmpCheckResult = useBakeryStore((s) => s.setGmpCheckResult);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const flyToCamera = useBakeryStore((s) => s.flyToCamera);

  if (activeModal !== 'gmpCheck') return null;

  const result = gmpCheckResult ?? runGmpCrossCheck();

  const handleRecheck = () => {
    setGmpCheckResult(runGmpCrossCheck());
  };

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(760px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GitCompareArrows size={16} color="#0f4c81" />
            <span style={{ fontSize: 14 }}>Hasil Cek Persilangan Alur GMP</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setActiveModal('none')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="panel-body" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {result.passed ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '14px 16px',
                borderRadius: 10,
                background: '#ecfdf5',
                border: '1px solid #6ee7b7',
                color: '#065f46',
              }}
            >
              <CheckCircle2 size={22} color="#10b981" style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>
                  Tidak ada cross-contamination path
                </div>
                <div style={{ fontSize: 12, marginTop: 3 }}>{result.summary}</div>
                <div style={{ fontSize: 11, color: '#047857', marginTop: 4 }}>
                  Total pemeriksaan pasangan segmen: <strong className="tabular-nums">{result.checksRun}</strong>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#fef2f2',
                  border: '1px solid #fca5a5',
                  color: '#991b1b',
                }}
              >
                <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                    Ditemukan {result.conflicts.length} potensi persilangan alur!
                  </div>
                  <div style={{ fontSize: 12, marginTop: 2 }}>{result.summary}</div>
                </div>
              </div>

              <div style={{ maxHeight: 300, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tingkat</th>
                      <th>Jalur A × Jalur B</th>
                      <th>Titik (X, Z)</th>
                      <th>Deskripsi &amp; Saran Perbaikan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.conflicts.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <span className={`badge ${c.severity === 'critical' ? 'badge-danger' : 'badge-warn'}`}>
                            {c.severity === 'critical' ? 'Kritis' : 'Peringatan'}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {c.pathA} × {c.pathB}
                        </td>
                        <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ padding: '2px 5px', fontSize: 11 }}
                            onClick={() => {
                              flyToCamera([c.point[0], 10, c.point[1] + 10], [c.point[0], 0.5, c.point[1]]);
                              setActiveModal('none');
                            }}
                          >
                            ({formatNumberId(c.point[0], 1)}, {formatNumberId(c.point[1], 1)}) m
                          </button>
                        </td>
                        <td>{c.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={handleRecheck}>
              Jalankan Ulang
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveModal('none')}>
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
