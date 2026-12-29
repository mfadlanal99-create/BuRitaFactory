import { PackageSearch, X } from 'lucide-react';
import { getActiveSimEngine } from '../sim/engine';
import { useBakeryStore } from '../store';
import type { Piece } from '../types';
import { formatSimClock } from './format';

const MAX_TRACE_CACHE = 60;
const recentTraceCache = new Map<string, Piece>();

function cacheTracePiece(piece: Piece) {
  recentTraceCache.delete(piece.id);
  recentTraceCache.set(piece.id, piece);
  if (recentTraceCache.size > MAX_TRACE_CACHE) {
    const oldestKey = recentTraceCache.keys().next().value;
    if (oldestKey) recentTraceCache.delete(oldestKey);
  }
}

export function TracePanel() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const selectedPieceId = useBakeryStore((s) => s.selectedPieceId);
  const tracedPieceHistory = useBakeryStore((s) => s.tracedPieceHistory);
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const selectPieceForTrace = useBakeryStore((s) => s.selectPieceForTrace);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);

  const finishedPieces: Piece[] = simSnapshot?.finishedPieces ?? [];
  const activePieces: Piece[] = simSnapshot?.pieces ?? [];

  const liveSelectedPiece = selectedPieceId
    ? (finishedPieces.find((p) => p.id === selectedPieceId) ??
      activePieces.find((p) => p.id === selectedPieceId) ??
      getActiveSimEngine()?.getPieceTrace(selectedPieceId) ??
      null)
    : null;

  if (liveSelectedPiece) {
    cacheTracePiece(liveSelectedPiece);
  }

  if (activeModal !== 'trace') return null;

  // Deduplicate quick-selector list: prioritize finished FG pieces, then active pieces
  const recentCandidates: Piece[] = [
    ...finishedPieces.slice(-14).reverse(),
    ...activePieces.slice(-8).reverse(),
  ].slice(0, 16);

  const selectedPiece =
    liveSelectedPiece ?? (selectedPieceId ? (recentTraceCache.get(selectedPieceId) ?? null) : null);

  const history = selectedPiece?.history ?? tracedPieceHistory;

  const statusBadge = (status: 'ok' | 'hold' | 'rejected') =>
    status === 'hold'
      ? { cls: 'badge-warn', label: 'HOLD' }
      : status === 'rejected'
        ? { cls: 'badge-danger', label: 'REJECTED' }
        : { cls: 'badge-ok', label: 'OK' };

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(860px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <PackageSearch size={16} color="#0f4c81" />
            <span style={{ fontSize: 14 }}>Ketertelusuran Produk End-to-End (Traceability)</span>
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
          {/* Quick selectors */}
          <div>
            <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
              Pilih Cepat Produk FG / Berjalan (atau klik produk langsung di 3D)
            </div>
            {recentCandidates.length === 0 ? (
              <div style={{ fontSize: 12, color: '#64748b', padding: '8px 0' }}>
                Belum ada unit produk terekam. Jalankan simulasi sejenak untuk menghasilkan data trace.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {recentCandidates.map((p) => {
                  const isActive = p.id === selectedPieceId;
                  const b = statusBadge(p.status);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
                      onClick={() => {
                        cacheTracePiece(p);
                        selectPieceForTrace(p.id, p.history);
                      }}
                      style={{ fontSize: 11, gap: 5 }}
                    >
                      <span className="tabular-nums" style={{ fontWeight: 700 }}>
                        {p.id}
                      </span>
                      <span style={{ opacity: 0.8 }}>{p.sku}</span>
                      <span
                        className={`badge ${b.cls}`}
                        style={{ fontSize: 9.5, padding: '0px 5px' }}
                      >
                        {b.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Piece Metadata */}
          {selectedPieceId ? (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 8,
                  padding: 10,
                  borderRadius: 8,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <MetaCell label="ID Produk" value={selectedPieceId} />
                <MetaCell label="SKU" value={selectedPiece?.sku ?? '-'} />
                <MetaCell label="Lot / Batch" value={selectedPiece?.lot ?? '-'} />
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Status Akhir
                  </div>
                  <div style={{ marginTop: 2 }}>
                    <span className={`badge ${statusBadge(selectedPiece?.status ?? 'ok').cls}`}>
                      {statusBadge(selectedPiece?.status ?? 'ok').label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Timeline table */}
              <div style={{ maxHeight: 300, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Stasiun</th>
                      <th>Masuk</th>
                      <th>Keluar</th>
                      <th>Pembacaan CCP/OPRP</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: 16 }}>
                          Riwayat lintasan belum tersedia untuk unit ini.
                        </td>
                      </tr>
                    ) : (
                      history.map((ev, idx) => {
                        const b = statusBadge(ev.status);
                        return (
                          <tr key={`${ev.stationId}-${idx}`}>
                            <td className="tabular-nums" style={{ color: '#64748b' }}>
                              {idx + 1}
                            </td>
                            <td>
                              <strong>{ev.stationId}</strong> — {ev.stationName}
                            </td>
                            <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                              {formatSimClock(ev.inSec)}
                            </td>
                            <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                              {formatSimClock(ev.outSec)}
                            </td>
                            <td>
                              {ev.ccpId ? (
                                <span>
                                  <strong>{ev.ccpId}:</strong> {ev.ccpReading ?? 'OK'}
                                </span>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>
                            <td>
                              <span className={`badge ${b.cls}`}>{b.label}</span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div
              style={{
                padding: '24px 16px',
                textAlign: 'center',
                color: '#64748b',
                borderRadius: 8,
                border: '1px dashed #cbd5e1',
                fontSize: 12.5,
              }}
            >
              Pilih salah satu produk di atas atau klik produk di dalam kanvas 3D untuk melihat garis
              jejak produksi dan riwayat CCP lengkap.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div className="tabular-nums" style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
        {value}
      </div>
    </div>
  );
}
