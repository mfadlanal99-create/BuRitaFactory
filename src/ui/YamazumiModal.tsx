import { useState } from 'react';
import { AlertOctagon, AlertTriangle, BarChart3, CheckCircle2, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SHIFT_DEFAULTS } from '../config/constants';
import { STATIONS } from '../config/stations';
import { useBakeryStore } from '../store';
import type { YamazumiEntry } from '../types';
import { formatNumberId, formatPercent } from './format';

export function YamazumiModal() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const scenario = useBakeryStore((s) => s.scenario);
  const demandRoti = useBakeryStore((s) => s.demandRoti);
  const demandBakpao = useBakeryStore((s) => s.demandBakpao);
  const cycleTimeOverrides = useBakeryStore((s) => s.cycleTimeOverrides);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const selectStation = useBakeryStore((s) => s.selectStation);

  const [tab, setTab] = useState<'roti' | 'bakpao'>('roti');

  if (activeModal !== 'yamazumi') return null;

  const baseDemand = tab === 'roti' ? demandRoti : demandBakpao;
  const effectiveDemand = scenario === 'demand_plus_20' ? baseDemand * 1.2 : baseDemand;
  const fallbackTakt = SHIFT_DEFAULTS.availableSec / Math.max(1, effectiveDemand);

  // Use live Yamazumi entries from simSnapshot; fall back cleanly to config stations
  const liveEntries = (simSnapshot?.yamazumi ?? []).filter((e) => e.line === tab);
  const entries: YamazumiEntry[] =
    liveEntries.length > 0
      ? liveEntries
      : STATIONS.filter((st) => st.line === tab).map((st) => {
          const baseCt =
            st.cycleTimeSec ??
            (st.batchSize && st.batchTimeSec ? st.batchTimeSec / st.batchSize : 2.0);
          const eff = cycleTimeOverrides[st.id] ?? baseCt;
          return {
            stationId: st.id,
            name: st.name,
            line: tab,
            cycleTimeSec: baseCt,
            taktSec: fallbackTakt,
            effectiveCycleSec: eff,
            operators: st.operators,
            utilization: 0,
            isBottleneck: false,
            overTakt: eff > fallbackTakt,
            kind: st.kind,
          };
        });

  const taktSec = entries[0]?.taktSec ?? fallbackTakt;
  const maxCycle = entries.reduce((acc, e) => Math.max(acc, e.effectiveCycleSec), 0);
  const maxY = Math.ceil(Math.max(maxCycle, taktSec, 0.5) * 1.2 * 10) / 10;
  const bottleneck = entries.find((e) => e.isBottleneck);
  const overTaktCount = entries.filter((e) => e.overTakt).length;
  const activeAdvice = (simSnapshot?.bottleneckAdvice ?? []).find((a) => a.line === tab);

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(920px, 95vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={16} color="#0f4c81" />
            <span style={{ fontSize: 14 }}>Grafik Yamazumi (Line Balancing vs Takt Time)</span>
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
          {/* Tabs & Summary strip */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${tab === 'roti' ? 'btn-primary' : ''}`}
                onClick={() => setTab('roti')}
              >
                Lini Roti (Target {formatNumberId(demandRoti)} pcs)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${tab === 'bakpao' ? 'btn-primary' : ''}`}
                onClick={() => setTab('bakpao')}
              >
                Lini Bakpao (Target {formatNumberId(demandBakpao)} pcs)
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, fontSize: 11.5 }}>
              <span className="badge badge-info tabular-nums">
                Takt: {formatNumberId(taktSec, 2)} dtk/pcs
              </span>
              {bottleneck && (
                <span className="badge badge-warn">
                  Bottleneck: {bottleneck.stationId} ({formatNumberId(bottleneck.effectiveCycleSec, 2)} s)
                </span>
              )}
              <span className={`badge ${overTaktCount > 0 ? 'badge-danger' : 'badge-ok'}`}>
                {overTaktCount > 0 ? `${overTaktCount} Stasiun > Takt` : 'Semua ≤ Takt'}
              </span>
            </div>
          </div>

          {/* Bottleneck Advisor Banner */}
          {activeAdvice && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
                padding: '9px 12px',
                borderRadius: 9,
                border: `1px solid ${
                  activeAdvice.severity === 'critical'
                    ? '#fecaca'
                    : activeAdvice.severity === 'warning'
                      ? '#fde68a'
                      : '#a7f3d0'
                }`,
                background:
                  activeAdvice.severity === 'critical'
                    ? '#fef2f2'
                    : activeAdvice.severity === 'warning'
                      ? '#fffbeb'
                      : '#ecfdf5',
                color:
                  activeAdvice.severity === 'critical'
                    ? '#991b1b'
                    : activeAdvice.severity === 'warning'
                      ? '#92400e'
                      : '#065f46',
                fontSize: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                {activeAdvice.severity === 'critical' ? (
                  <AlertOctagon size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                ) : activeAdvice.severity === 'warning' ? (
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                ) : (
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                )}
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>
                    Advisor Bottleneck ({activeAdvice.stationId} — {activeAdvice.stationName})
                  </div>
                  <div style={{ fontSize: 11.5, lineHeight: 1.4 }}>{activeAdvice.recommendation}</div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  selectStation(activeAdvice.stationId);
                  setActiveModal('none');
                }}
                style={{ flexShrink: 0 }}
              >
                Detail {activeAdvice.stationId}
              </button>
            </div>
          )}

          {/* Bar Chart */}
          <div
            style={{
              height: 290,
              padding: '12px 10px 4px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={entries} margin={{ top: 14, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stationId" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                <YAxis
                  domain={[0, maxY]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  label={{
                    value: 'Detik / pcs',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 18,
                    fontSize: 11,
                    fill: '#475569',
                  }}
                />
                <Tooltip
                  formatter={(value) => [`${formatNumberId(Number(value), 2)} dtk/pcs`, 'Cycle Time Efektif']}
                  labelFormatter={(id) => {
                    const row = entries.find((e) => e.stationId === id);
                    return row ? `${row.stationId} — ${row.name}` : String(id);
                  }}
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #cbd5e1' }}
                />
                <ReferenceLine
                  y={taktSec}
                  stroke="#dc2626"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  label={{
                    value: `Takt ${formatNumberId(taktSec, 2)} s`,
                    fill: '#b91c1c',
                    fontSize: 11,
                    fontWeight: 700,
                    position: 'top',
                  }}
                />
                <Bar dataKey="effectiveCycleSec" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {entries.map((entry) => {
                    const color =
                      entry.overTakt || entry.isBottleneck
                        ? '#ef4444'
                        : entry.effectiveCycleSec / taktSec >= 0.88
                          ? '#f59e0b'
                          : '#0f4c81';
                    return <Cell key={entry.stationId} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Summary Table */}
          <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Stasiun</th>
                  <th>Nama Proses</th>
                  <th>Tipe</th>
                  <th style={{ textAlign: 'right' }}>CT Efektif</th>
                  <th style={{ textAlign: 'right' }}>Takt</th>
                  <th style={{ textAlign: 'right' }}>Operator</th>
                  <th style={{ textAlign: 'right' }}>Utilisasi</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr
                    key={e.stationId}
                    onClick={() => {
                      selectStation(e.stationId);
                      setActiveModal('none');
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <td style={{ fontWeight: 700 }}>{e.stationId}</td>
                    <td>{e.name}</td>
                    <td style={{ fontSize: 11, color: '#64748b' }}>
                      {e.kind === 'one_piece'
                        ? 'OPF'
                        : e.kind === 'batch'
                          ? 'Batch'
                          : 'Dwell'}
                    </td>
                    <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {formatNumberId(e.effectiveCycleSec, 2)} s
                    </td>
                    <td className="tabular-nums" style={{ textAlign: 'right' }}>
                      {formatNumberId(e.taktSec, 2)} s
                    </td>
                    <td className="tabular-nums" style={{ textAlign: 'right' }}>
                      {e.operators}
                    </td>
                    <td className="tabular-nums" style={{ textAlign: 'right' }}>
                      {formatPercent(e.utilization, 0)}
                    </td>
                    <td>
                      {e.overTakt ? (
                        <span className="badge badge-danger">Over Takt</span>
                      ) : e.isBottleneck ? (
                        <span className="badge badge-warn">Bottleneck</span>
                      ) : (
                        <span className="badge badge-ok">OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
