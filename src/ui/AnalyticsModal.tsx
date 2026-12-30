import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Droplets,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Snowflake,
  Thermometer,
  TrendingUp,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEMAND_LIMITS, ECONOMICS_DEFAULTS, SHIFT_DEFAULTS, ZONE_COLORS } from '../config/constants';
import { FACILITY_CONFIG } from '../config/facilities';
import { playUiClick } from '../sim/audio';
import { exportShiftReportCsv } from '../sim/reportExport';
import { useBakeryStore } from '../store';
import type { BottleneckAdvice, LineKpi, RoomClimateTarget } from '../types';
import {
  formatNumberId,
  formatPercent,
  formatRupiah,
  formatSimClock,
  ZONE_BADGE_LABELS,
} from './format';

type AnalyticsTab = 'oee' | 'utilities' | 'whatif';

function oeeStatusColor(value: number): string {
  if (value >= 0.85) return '#047857';
  if (value >= 0.65) return '#b45309';
  return '#b91c1c';
}

function computeLiveClimate(
  target: RoomClimateTarget,
  index: number,
  simTimeSec: number
): { tempC: number; rhPct: number } {
  const tempMid = (target.tempMinC + target.tempMaxC) / 2;
  const tempAmp = ((target.tempMaxC - target.tempMinC) / 2) * 0.65;
  const rhMid = (target.rhMinPct + target.rhMaxPct) / 2;
  const rhAmp = ((target.rhMaxPct - target.rhMinPct) / 2) * 0.65;

  const tempC = tempMid + Math.sin(simTimeSec * 0.04 + index * 1.7) * tempAmp;
  const rhPct = rhMid + Math.cos(simTimeSec * 0.031 + index * 2.3) * rhAmp;
  return { tempC, rhPct };
}

function formatPressurePa(pa: number): string {
  if (pa > 0) return `+${pa} Pa`;
  if (pa < 0) return `${pa} Pa`;
  return '0 Pa';
}

function getPressureStyle(pa: number): { bg: string; border: string; color: string } {
  if (pa >= 15) return { bg: '#ecfdf5', border: '#6ee7b7', color: '#047857' };
  if (pa >= 10) return { bg: '#f0f9ff', border: '#7dd3fc', color: '#0369a1' };
  if (pa > 0) return { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' };
  return { bg: '#f1f5f9', border: '#cbd5e1', color: '#475569' };
}

function OeeWaterfallCard({ title, lineKpi }: { title: string; lineKpi?: LineKpi }) {
  const avail = lineKpi?.availability ?? 0;
  const perf = lineKpi?.performance ?? 0;
  const qual = lineKpi?.quality ?? 0;
  const oee = lineKpi?.oee ?? 0;

  const rows: { label: string; value: number; color: string; bold?: boolean }[] = [
    { label: 'Ketersediaan (Availability)', value: avail, color: '#2563eb' },
    { label: 'Performa (Performance)', value: perf, color: '#0f4c81' },
    { label: 'Kualitas (Quality)', value: qual, color: '#10b981' },
    { label: 'Total OEE', value: oee, color: oeeStatusColor(oee), bold: true },
  ];

  return (
    <div
      style={{
        flex: 1,
        minWidth: 260,
        padding: '12px 14px',
        borderRadius: 10,
        border: '1px solid #e2e8f0',
        background: '#f8fafc',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 10,
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{title}</span>
        <span
          className="badge tabular-nums"
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            color: oeeStatusColor(oee),
          }}
        >
          OEE {formatPercent(oee, 1)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((row) => {
          const pct = Math.max(0, Math.min(100, row.value * 100));
          return (
            <div key={row.label}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11.5,
                  fontWeight: row.bold ? 700 : 500,
                  color: row.bold ? '#0f172a' : '#475569',
                  marginBottom: 3,
                }}
              >
                <span>{row.label}</span>
                <span className="tabular-nums" style={{ color: row.bold ? row.color : '#0f172a' }}>
                  {formatPercent(row.value, 1)}
                </span>
              </div>
              <div
                style={{
                  height: row.bold ? 9 : 7,
                  borderRadius: 999,
                  background: '#e2e8f0',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: row.color,
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdviceCard({
  advice,
  onSelectStation,
}: {
  advice: BottleneckAdvice;
  onSelectStation: (stationId: string) => void;
}) {
  const palette =
    advice.severity === 'critical'
      ? { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', badge: 'badge-danger', label: 'Kritis' }
      : advice.severity === 'warning'
        ? { bg: '#fffbeb', border: '#fde68a', text: '#92400e', badge: 'badge-warn', label: 'Waspada' }
        : { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46', badge: 'badge-ok', label: 'Seimbang' };

  const Icon =
    advice.severity === 'critical'
      ? AlertOctagon
      : advice.severity === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  return (
    <div
      style={{
        padding: '10px 12px',
        borderRadius: 10,
        border: `1px solid ${palette.border}`,
        background: palette.bg,
        color: palette.text,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12.5 }}>
          <Icon size={15} />
          <span>
            Lini {advice.line === 'roti' ? 'Roti' : 'Bakpao'} — {advice.stationId} ({advice.stationName})
          </span>
        </div>
        <span className={`badge ${palette.badge}`}>{palette.label}</span>
      </div>
      <div style={{ fontSize: 11.5, lineHeight: 1.45 }}>{advice.recommendation}</div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 11,
          marginTop: 2,
        }}
      >
        <span className="tabular-nums">
          Cycle Time: <strong>{formatNumberId(advice.cycleTimeSec, 2)} dtk</strong> · Takt:{' '}
          <strong>{formatNumberId(advice.taktSec, 2)} dtk</strong>
        </span>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => onSelectStation(advice.stationId)}
          style={{ padding: '2px 8px', fontSize: 11 }}
        >
          Buka Stasiun {advice.stationId}
        </button>
      </div>
    </div>
  );
}

export function AnalyticsModal() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const simTimeSec = useBakeryStore((s) => s.simTimeSec);
  const deviationLog = useBakeryStore((s) => s.deviationLog);
  const auditScores = useBakeryStore((s) => s.auditScores);
  const demandRoti = useBakeryStore((s) => s.demandRoti);
  const demandBakpao = useBakeryStore((s) => s.demandBakpao);
  const scenario = useBakeryStore((s) => s.scenario);
  const soundEnabled = useBakeryStore((s) => s.soundEnabled);

  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const setDemandRoti = useBakeryStore((s) => s.setDemandRoti);
  const setDemandBakpao = useBakeryStore((s) => s.setDemandBakpao);
  const selectStation = useBakeryStore((s) => s.selectStation);

  const [tab, setTab] = useState<AnalyticsTab>('oee');
  const [toastVisible, setToastVisible] = useState(false);

  useEffect(() => {
    if (!toastVisible) return;
    const timer = window.setTimeout(() => setToastVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, [toastVisible]);

  if (activeModal !== 'analytics') return null;

  const kpi = simSnapshot?.kpi;
  const utilities = simSnapshot?.utilities;
  const financials = simSnapshot?.financials;
  const logistics = simSnapshot?.logistics;
  const historySeries = (simSnapshot?.historySeries ?? []).map((pt) => ({
    ...pt,
    oeePct: Math.round(pt.globalOee * 1000) / 10,
  }));
  const adviceList = simSnapshot?.bottleneckAdvice ?? [];

  const scenarioMult = scenario === 'demand_plus_20' ? 1.2 : 1;
  const effectiveDemandRoti = Math.round(demandRoti * scenarioMult);
  const effectiveDemandBakpao = Math.round(demandBakpao * scenarioMult);
  const liveTaktRoti = SHIFT_DEFAULTS.availableSec / Math.max(1, effectiveDemandRoti);
  const liveTaktBakpao = SHIFT_DEFAULTS.availableSec / Math.max(1, effectiveDemandBakpao);

  const handleExportCsv = () => {
    if (!simSnapshot) return;
    if (soundEnabled) playUiClick();
    exportShiftReportCsv(simSnapshot, deviationLog, auditScores, demandRoti, demandBakpao);
    setToastVisible(true);
  };

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(960px, 95vw)', position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={17} color="#0f4c81" />
            <span style={{ fontSize: 14.5 }}>Analitik Eksekutif &amp; Laporan Shift</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {toastVisible && (
              <span
                className="badge badge-ok"
                style={{ fontSize: 11.5, padding: '3px 10px' }}
              >
                <CheckCircle2 size={13} />
                Laporan CSV diunduh!
              </span>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleExportCsv}
              disabled={!simSnapshot}
              title="Unduh laporan shift lengkap dalam format CSV"
              style={{ fontWeight: 600 }}
            >
              <Download size={13} />
              <span>Ekspor Laporan Shift (CSV)</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setActiveModal('none')}
              title="Tutup"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 16px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${tab === 'oee' ? 'btn-primary' : ''}`}
            onClick={() => setTab('oee')}
          >
            <TrendingUp size={13} />
            <span>OEE &amp; Tren Live</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'utilities' ? 'btn-primary' : ''}`}
            onClick={() => setTab('utilities')}
          >
            <Zap size={13} />
            <span>Utilitas &amp; Finansial (COPQ)</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'whatif' ? 'btn-primary' : ''}`}
            onClick={() => setTab('whatif')}
          >
            <SlidersHorizontal size={13} />
            <span>Simulasi What-If Demand</span>
          </button>
        </div>

        {/* Tab Body */}
        <div
          className="panel-body"
          style={{
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
          }}
        >
          {/* TAB 1: OEE & TREN LIVE */}
          {tab === 'oee' && (
            <>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <OeeWaterfallCard title="Lini Roti (Waterfall OEE)" lineKpi={kpi?.roti} />
                <OeeWaterfallCard title="Lini Bakpao (Waterfall OEE)" lineKpi={kpi?.bakpao} />
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>
                    Tren Laju Produksi (pcs/jam) &amp; OEE Global (%)
                  </span>
                  <span style={{ fontSize: 11, color: '#64748b' }}>
                    Sampel per 30 detik simulasi ({historySeries.length} titik)
                  </span>
                </div>

                <div style={{ height: 245 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={historySeries}
                      margin={{ top: 10, right: 16, left: -4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="rotiGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f4c81" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#0f4c81" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="bakpaoGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSec"
                        tickFormatter={(v) => formatSimClock(Number(v))}
                        tick={{ fontSize: 10.5, fill: '#64748b' }}
                      />
                      <YAxis
                        yAxisId="rate"
                        tick={{ fontSize: 10.5, fill: '#64748b' }}
                        label={{
                          value: 'pcs / jam',
                          angle: -90,
                          position: 'insideLeft',
                          offset: 14,
                          fontSize: 10.5,
                          fill: '#475569',
                        }}
                      />
                      <YAxis
                        yAxisId="oee"
                        orientation="right"
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 10.5, fill: '#b45309' }}
                      />
                      <Tooltip
                        labelFormatter={(v) => `Waktu Simulasi: ${formatSimClock(Number(v))}`}
                        formatter={(value, name) => {
                          if (name === 'OEE Global (%)') {
                            return [`${formatNumberId(Number(value), 1)}%`, name];
                          }
                          return [`${formatNumberId(Number(value), 0)} pcs/jam`, name];
                        }}
                        contentStyle={{
                          fontSize: 11.5,
                          borderRadius: 8,
                          border: '1px solid #cbd5e1',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11.5 }} />
                      <Area
                        yAxisId="rate"
                        type="monotone"
                        dataKey="rotiThroughputHr"
                        name="Laju Roti (pcs/jam)"
                        stroke="#0f4c81"
                        strokeWidth={2}
                        fill="url(#rotiGrad)"
                        isAnimationActive={false}
                      />
                      <Area
                        yAxisId="rate"
                        type="monotone"
                        dataKey="bakpaoThroughputHr"
                        name="Laju Bakpao (pcs/jam)"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#bakpaoGrad)"
                        isAnimationActive={false}
                      />
                      <Area
                        yAxisId="oee"
                        type="monotone"
                        dataKey="oeePct"
                        name="OEE Global (%)"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        fill="none"
                        strokeDasharray="5 3"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: UTILITAS & FINANSIAL (COPQ) */}
          {tab === 'utilities' && (
            <>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: 8,
                  }}
                >
                  Telemetri Utilitas Pabrik (Live)
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b45309', fontSize: 11.5, fontWeight: 600 }}>
                      <Zap size={14} />
                      <span>Listrik</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#0f172a', marginTop: 6 }}>
                      {formatNumberId(utilities?.powerKw ?? 0, 1)} <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>kW</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                      Total: {formatNumberId(utilities?.powerKwh ?? 0, 2)} kWh
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#dc2626', fontSize: 11.5, fontWeight: 600 }}>
                      <Flame size={14} />
                      <span>Steam Boiler</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#0f172a', marginTop: 6 }}>
                      {formatNumberId(utilities?.steamKgPerHr ?? 0, 0)} <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>kg/jam</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                      Total: {formatNumberId(utilities?.steamKgTotal ?? 0, 1)} kg
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#2563eb', fontSize: 11.5, fontWeight: 600 }}>
                      <Droplets size={14} />
                      <span>Air WTP</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#0f172a', marginTop: 6 }}>
                      {formatNumberId(utilities?.waterLPerHr ?? 0, 0)} <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>L/jam</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                      Total: {formatNumberId(utilities?.waterLTotal ?? 0, 0)} L
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#0891b2', fontSize: 11.5, fontWeight: 600 }}>
                      <Snowflake size={14} />
                      <span>Refrigerasi</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#0f172a', marginTop: 6 }}>
                      {formatNumberId(utilities?.refrigerationKw ?? 0, 1)} <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>kW</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                      Chiller, Freezer &amp; Cold Room
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: 8,
                  }}
                >
                  Ringkasan Finansial &amp; Cost of Poor Quality (COPQ)
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: 10,
                      border: '1px solid #bfdbfe',
                      background: '#eff6ff',
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#1e40af' }}>
                      Estimasi Nilai Produksi
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
                      {formatRupiah(financials?.revenueIdr ?? 0)}
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                      Acuan: Roti {formatRupiah(financials?.unitPriceRotiIdr ?? ECONOMICS_DEFAULTS.unitPriceRotiIdr)}/pcs · Bakpao{' '}
                      {formatRupiah(financials?.unitPriceBakpaoIdr ?? ECONOMICS_DEFAULTS.unitPriceBakpaoIdr)}/pcs
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '14px',
                      borderRadius: 10,
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#b91c1c' }}>
                      Kerugian Scrap (COPQ)
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: '#b91c1c', marginTop: 4 }}>
                      {formatRupiah(financials?.scrapLossIdr ?? 0)}
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#7f1d1d', marginTop: 3 }}>
                      Total Reject: {formatNumberId(kpi?.totalRejects ?? 0)} pcs (dihitung berbasis HPP)
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '14px',
                      borderRadius: 10,
                      border: '1px solid #fde68a',
                      background: '#fffbeb',
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#b45309' }}>
                      Nilai Produk HOLD (Karantina CCP)
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: '#b45309', marginTop: 4 }}>
                      {formatRupiah(financials?.holdValueIdr ?? 0)}
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#78350f', marginTop: 3 }}>
                      Total HOLD: {formatNumberId(kpi?.totalHolds ?? 0)} pcs menunggu disposisi QC
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '14px',
                      borderRadius: 10,
                      border: '1px solid #a7f3d0',
                      background: '#ecfdf5',
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#047857' }}>
                      Nilai Bersih Output Shift
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: '#047857', marginTop: 4 }}>
                      {formatRupiah(financials?.netOutputValueIdr ?? 0)}
                    </div>
                    <div style={{ fontSize: 11, color: '#065f46', marginTop: 3 }}>
                      Estimasi Nilai Produksi dikurangi Kerugian Scrap
                    </div>
                  </div>
                </div>
              </div>

              {/* Real-Time Mass Balance, Belt Speeds & Truck Logistics */}
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#334155',
                    marginBottom: 8,
                  }}
                >
                  <Truck size={14} color="#0284c7" />
                  <span>Alur Material, Neraca Massa &amp; Logistik Truk (Real-Time)</span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>
                      Konsumsi Bahan Baku (RM + 3% Loss)
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginTop: 3 }}>
                      {formatNumberId(logistics?.rmConsumedKg ?? 0, 1)} kg
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                      {formatNumberId(logistics?.rmPalletsUsed ?? 0, 2)} palet RM (@500 kg)
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid #bfdbfe',
                      background: '#eff6ff',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#1d4ed8' }}>
                      Kecepatan Sabuk Konveyor (OPF)
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 700, color: '#1e3a8a', marginTop: 4 }}>
                      Roti: {(logistics?.rotiBeltSpeedMps ?? 0.2).toFixed(3)} m/s
                      <span style={{ fontWeight: 500, color: '#3b82f6' }}> (takt {formatNumberId(kpi?.roti.taktSec ?? 2.1, 1)} s)</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 13, fontWeight: 700, color: '#1e3a8a', marginTop: 2 }}>
                      Bakpao: {(logistics?.bakpaoBeltSpeedMps ?? 0.086).toFixed(3)} m/s
                      <span style={{ fontWeight: 500, color: '#3b82f6' }}> (takt {formatNumberId(kpi?.bakpao.taktSec ?? 4.2, 1)} s)</span>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid #fde68a',
                      background: '#fffbeb',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#b45309' }}>
                      Output Karton &amp; Palet FG
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 700, color: '#78350f', marginTop: 4 }}>
                      Roti: {formatNumberId(logistics?.fgCartonsRoti ?? 0)} ktn · {formatNumberId(logistics?.fgPalletsRoti ?? 0, 2)} palet
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 13, fontWeight: 600, color: '#92400e', marginTop: 2 }}>
                      Bakpao: {formatNumberId(logistics?.fgCartonsBakpao ?? 0)} ktn · {formatNumberId(logistics?.fgPalletsBakpao ?? 0, 2)} palet
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid #bae6fd',
                      background: '#f0f9ff',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#0369a1' }}>
                      Siklus Truk RM &amp; FG Cold Chain
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#0f172a', marginTop: 4 }}>
                      RM ({logistics?.rmTrucksReceived ?? 1} masuk):{' '}
                      <span style={{ color: '#0284c7' }}>{logistics?.rmTruckPhase ?? 'Masuk Gerbang'}</span>
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#0f172a', marginTop: 3 }}>
                      FG ({logistics?.fgTrucksDispatched ?? 0} kirim):{' '}
                      <span style={{ color: '#0369a1' }}>{logistics?.fgTruckPhase ?? 'Muat Karton di Dock FG-1'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Room Climate Monitor (HVAC) */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#334155',
                    }}
                  >
                    <Thermometer size={14} color="#0284c7" />
                    <span>Monitor Suhu, RH &amp; Tekanan Ruangan (HVAC)</span>
                  </div>
                  <span style={{ fontSize: 10.5, color: '#64748b' }}>
                    Kaskade Positif: White (+15 Pa) &rarr; Grey (+10 Pa) &rarr; Filling / FG (+8 Pa) &rarr; Black / QC (+5 Pa) &rarr; Luar (0 Pa)
                  </span>
                </div>

                <div
                  style={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    overflowX: 'auto',
                  }}
                >
                  <table className="data-table" style={{ fontSize: 11.5 }}>
                    <thead>
                      <tr>
                        <th>Ruangan &amp; Zona</th>
                        <th>AHU / Filter</th>
                        <th style={{ textAlign: 'right' }}>Suhu (°C)</th>
                        <th style={{ textAlign: 'right' }}>RH (%)</th>
                        <th style={{ textAlign: 'center' }}>Tekanan (Pa)</th>
                        <th style={{ textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {FACILITY_CONFIG.roomClimateTargets.map((target, idx) => {
                        const live = computeLiveClimate(target, idx, simTimeSec);
                        const pressureStyle = getPressureStyle(target.pressurePa);
                        const zoneColor = ZONE_COLORS[target.zone];
                        return (
                          <tr key={target.id}>
                            <td style={{ verticalAlign: 'middle' }}>
                              <div style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.3 }}>
                                {target.roomName}
                              </div>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  fontSize: 10.5,
                                  color: '#64748b',
                                  marginTop: 2,
                                }}
                              >
                                <span
                                  style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: 2,
                                    background: zoneColor,
                                    border: '1px solid rgba(15,23,42,0.16)',
                                    flexShrink: 0,
                                  }}
                                />
                                <span>{ZONE_BADGE_LABELS[target.zone]}</span>
                              </div>
                            </td>
                            <td style={{ verticalAlign: 'middle' }}>
                              <span style={{ fontWeight: 600, color: '#0f172a' }}>
                                {target.ahuCode}
                              </span>
                              <span style={{ color: '#94a3b8' }}> &middot; </span>
                              <span style={{ color: '#475569' }}>{target.filterClass}</span>
                            </td>
                            <td style={{ textAlign: 'right', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                              <div className="tabular-nums" style={{ fontWeight: 700, color: '#0f172a' }}>
                                {formatNumberId(live.tempC, 1)} °C
                              </div>
                              <div className="tabular-nums" style={{ fontSize: 10, color: '#64748b' }}>
                                Target {formatNumberId(target.tempMinC, 0)}–{formatNumberId(target.tempMaxC, 0)} °C
                              </div>
                            </td>
                            <td style={{ textAlign: 'right', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                              <div className="tabular-nums" style={{ fontWeight: 700, color: '#0f172a' }}>
                                {formatNumberId(live.rhPct, 1)}%
                              </div>
                              <div className="tabular-nums" style={{ fontSize: 10, color: '#64748b' }}>
                                Target {formatNumberId(target.rhMinPct, 0)}–{formatNumberId(target.rhMaxPct, 0)}%
                              </div>
                            </td>
                            <td style={{ textAlign: 'center', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                              <span
                                className="badge tabular-nums"
                                style={{
                                  background: pressureStyle.bg,
                                  border: `1px solid ${pressureStyle.border}`,
                                  color: pressureStyle.color,
                                  fontWeight: 700,
                                  fontSize: 11,
                                  padding: '2px 8px',
                                }}
                              >
                                {formatPressurePa(target.pressurePa)}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                              <span
                                className="badge badge-ok"
                                style={{
                                  fontSize: 10,
                                  letterSpacing: '0.03em',
                                  padding: '2px 8px',
                                }}
                              >
                                TERKENDALI
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: SIMULASI WHAT-IF DEMAND */}
          {tab === 'whatif' && (
            <>
              <div
                style={{
                  padding: '14px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                      Pengaturan Target Permintaan per Shift (7 Jam Efektif)
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      Geser slider untuk menghitung ulang Takt Time &amp; mendeteksi bottleneck secara langsung.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setDemandRoti(SHIFT_DEFAULTS.rotiDemandPerShift);
                      setDemandBakpao(SHIFT_DEFAULTS.bakpaoDemandPerShift);
                    }}
                  >
                    <RotateCcw size={12} />
                    <span>Reset Standar</span>
                  </button>
                </div>

                {scenario === 'demand_plus_20' && (
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: 6,
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      color: '#92400e',
                      fontSize: 11.5,
                      fontWeight: 500,
                    }}
                  >
                    Skenario <strong>Permintaan +20%</strong> sedang aktif — permintaan efektif dikalikan 1,2× otomatis.
                  </div>
                )}

                {/* Roti Slider */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 12.5, color: '#0f172a' }}>
                      Target Roti / Shift
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 13.5, color: '#0f4c81' }}>
                        {formatNumberId(demandRoti)} pcs
                      </span>
                      <span className="badge badge-info tabular-nums">
                        Takt: {formatNumberId(liveTaktRoti, 2)} dtk/pcs
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={DEMAND_LIMITS.rotiMin}
                    max={DEMAND_LIMITS.rotiMax}
                    step={DEMAND_LIMITS.rotiStep}
                    value={demandRoti}
                    onChange={(e) => setDemandRoti(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#64748b' }}>
                    <span>{formatNumberId(DEMAND_LIMITS.rotiMin)} pcs</span>
                    <span>Standar: {formatNumberId(SHIFT_DEFAULTS.rotiDemandPerShift)} pcs</span>
                    <span>{formatNumberId(DEMAND_LIMITS.rotiMax)} pcs</span>
                  </div>
                </div>

                {/* Bakpao Slider */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 12.5, color: '#0f172a' }}>
                      Target Bakpao / Shift
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 13.5, color: '#047857' }}>
                        {formatNumberId(demandBakpao)} pcs
                      </span>
                      <span className="badge badge-ok tabular-nums">
                        Takt: {formatNumberId(liveTaktBakpao, 2)} dtk/pcs
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={DEMAND_LIMITS.bakpaoMin}
                    max={DEMAND_LIMITS.bakpaoMax}
                    step={DEMAND_LIMITS.bakpaoStep}
                    value={demandBakpao}
                    onChange={(e) => setDemandBakpao(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#64748b' }}>
                    <span>{formatNumberId(DEMAND_LIMITS.bakpaoMin)} pcs</span>
                    <span>Standar: {formatNumberId(SHIFT_DEFAULTS.bakpaoDemandPerShift)} pcs</span>
                    <span>{formatNumberId(DEMAND_LIMITS.bakpaoMax)} pcs</span>
                  </div>
                </div>
              </div>

              {/* Bottleneck Advice Cards */}
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: 8,
                  }}
                >
                  Analisis Bottleneck &amp; Rekomendasi Balancing Live
                </div>
                {adviceList.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                    {adviceList.map((adv) => (
                      <AdviceCard
                        key={adv.line}
                        advice={adv}
                        onSelectStation={(stId) => {
                          selectStation(stId);
                          setActiveModal('none');
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      color: '#64748b',
                      fontSize: 12,
                    }}
                  >
                    Menunggu data simulasi live untuk analisis bottleneck...
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
