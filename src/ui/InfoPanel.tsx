import {
  AlertTriangle,
  Clock,
  Gauge,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  SHIFT_DEFAULTS,
  STATE_COLORS,
  STATE_LABELS_ID,
  TOOL_COLOR_HEX,
  TOOL_COLOR_LABELS_ID,
} from '../config/constants';
import { STATION_BY_ID } from '../config/stations';
import { useBakeryStore } from '../store';
import {
  formatDurationSec,
  formatNumberId,
  formatPercent,
  getStateBadgeClass,
  ZONE_BADGE_LABELS,
} from './format';

const LINE_LABELS = {
  roti: 'Lini Roti',
  bakpao: 'Lini Bakpao',
  filling: 'Dapur Filling',
  shared: 'Bersama',
} as const;

const KIND_LABELS = {
  one_piece: 'One Piece Flow',
  batch: 'Batch Mengalir',
  continuous_dwell: 'Kontinu (Dwell)',
} as const;

export function InfoPanel() {
  const selectedStationId = useBakeryStore((s) => s.selectedStationId);
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const scenario = useBakeryStore((s) => s.scenario);
  const operatorOverrides = useBakeryStore((s) => s.operatorOverrides);
  const cycleTimeOverrides = useBakeryStore((s) => s.cycleTimeOverrides);
  const selectStation = useBakeryStore((s) => s.selectStation);
  const selectHaccp = useBakeryStore((s) => s.selectHaccp);
  const setOperatorOverride = useBakeryStore((s) => s.setOperatorOverride);
  const setCycleTimeOverride = useBakeryStore((s) => s.setCycleTimeOverride);

  if (!selectedStationId) return null;
  const station = STATION_BY_ID[selectedStationId];
  if (!station) return null;

  const rt = simSnapshot?.stations[station.id];
  const state = rt?.state ?? 'idle';
  const baseTakt =
    station.line === 'roti'
      ? SHIFT_DEFAULTS.rotiTaktSec
      : station.line === 'bakpao'
        ? SHIFT_DEFAULTS.bakpaoTaktSec
        : SHIFT_DEFAULTS.bakpaoTaktSec;
  const taktSec = scenario === 'demand_plus_20' ? baseTakt / 1.2 : baseTakt;

  const baseCycle =
    station.cycleTimeSec ??
    (station.batchSize && station.batchTimeSec
      ? station.batchTimeSec / station.batchSize
      : 2.0);
  const overrideCycle = cycleTimeOverrides[station.id];
  const overrideOps = operatorOverrides[station.id];
  const displayOps = overrideOps ?? station.operators;
  const displayCycle = overrideCycle ?? rt?.effectiveCycleSec ?? baseCycle;
  const cyclePct = Math.min(140, (displayCycle / taktSec) * 100);
  const overTakt = station.line !== 'filling' && displayCycle > taktSec;
  const linkedHaccpId = station.ccpId ?? station.oprpId;

  return (
    <aside
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        top: 72,
        right: 10,
        width: 332,
        maxHeight: 'calc(100vh - 338px)',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(255, 255, 255, 0.94)',
        border: '1px solid #e2e8f0',
        zIndex: 18,
      }}
    >
      {/* Header */}
      <div className="panel-header" style={{ alignItems: 'flex-start', padding: '10px 12px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              className="tabular-nums"
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 4,
                background: '#0f172a',
                color: '#ffffff',
              }}
            >
              {station.id} · {station.assetCode}
            </span>
            <span className={`badge ${getStateBadgeClass(state)}`}>
              <span
                className="dot"
                style={{ width: 6, height: 6, background: STATE_COLORS[state] }}
              />
              {STATE_LABELS_ID[state]}
            </span>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
            {station.name}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>
            {LINE_LABELS[station.line]} · {ZONE_BADGE_LABELS[station.zone]}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => selectStation(null)}
          title="Tutup Panel"
          style={{ width: 26, height: 26, flexShrink: 0 }}
        >
          <X size={15} />
        </button>
      </div>

      {/* Body */}
      <div className="panel-body" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Alarm message if any */}
        {rt?.alarmMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 8px',
              borderRadius: 6,
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: 11.5,
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={14} />
            <span>{rt.alarmMessage}</span>
          </div>
        )}

        {/* Linked CCP / OPRP button */}
        {linkedHaccpId && (
          <button
            type="button"
            className={`btn btn-sm ${station.ccpId ? 'btn-danger' : 'btn-active'}`}
            onClick={() => selectHaccp(linkedHaccpId)}
            style={{ width: '100%', justifyContent: 'space-between', fontWeight: 600 }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Shield size={13} />
              <span>
                {station.ccpId ? `Titik Kritis ${linkedHaccpId}` : `Program ${linkedHaccpId}`}
              </span>
            </span>
            <span style={{ fontSize: 11 }}>Buka Kartu →</span>
          </button>
        )}

        {/* Description */}
        <p style={{ margin: 0, fontSize: 11.5, color: '#475569' }}>{station.description}</p>

        {/* Live OEE summary */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 6,
          }}
        >
          <MiniStat label="OEE" value={formatPercent(rt?.oee ?? 0, 0)} accent="#0f4c81" />
          <MiniStat label="Avail." value={formatPercent(rt?.availability ?? 0, 0)} />
          <MiniStat label="Perf." value={formatPercent(rt?.performance ?? 0, 0)} />
          <MiniStat label="Qual." value={formatPercent(rt?.quality ?? 1, 0)} />
        </div>

        {/* Counters */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 6,
          }}
        >
          <MiniStat label="Output" value={formatNumberId(rt?.processedCount ?? 0)} />
          <MiniStat label="WIP In/Out" value={`${rt?.inBufferCount ?? 0}/${rt?.outBufferCount ?? 0}`} />
          <MiniStat
            label="Hold/Rej"
            value={`${rt?.holdCount ?? 0}/${rt?.rejectCount ?? 0}`}
            accent={(rt?.holdCount ?? 0) + (rt?.rejectCount ?? 0) > 0 ? '#b91c1c' : undefined}
          />
        </div>

        {/* Cycle Time vs Takt bar */}
        <div
          style={{
            padding: '8px 9px',
            borderRadius: 8,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 11,
              marginBottom: 5,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
              <Clock size={12} color="#0f4c81" />
              Siklus vs Takt
            </span>
            <span
              className="tabular-nums"
              style={{ fontWeight: 700, color: overTakt ? '#b91c1c' : '#047857' }}
            >
              {formatNumberId(displayCycle, 2)} s / {formatNumberId(taktSec, 2)} s
            </span>
          </div>
          <div
            style={{
              position: 'relative',
              height: 8,
              background: '#e2e8f0',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.min(100, (cyclePct / 140) * 100)}%`,
                height: '100%',
                background: overTakt ? '#ef4444' : '#10b981',
                borderRadius: 999,
                transition: 'width 0.2s ease',
              }}
            />
            <div
              title={`Takt ${formatNumberId(taktSec, 2)} s`}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${(100 / 140) * 100}%`,
                width: 2,
                background: '#0f172a',
              }}
            />
          </div>
          {rt?.isBottleneck && (
            <div style={{ fontSize: 10.5, color: '#b91c1c', fontWeight: 600, marginTop: 4 }}>
              ⚠ Bottleneck aktif pada lini ini
            </div>
          )}
        </div>

        {/* Interactive Overrides: Operators & Cycle Time */}
        <div
          style={{
            padding: '8px 9px',
            borderRadius: 8,
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Gauge size={12} />
            Override Simulasi Langsung
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={12} />
              Operator
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <button
                type="button"
                className="btn btn-sm btn-icon"
                style={{ width: 24, height: 24 }}
                onClick={() => setOperatorOverride(station.id, Math.max(0, displayOps - 1))}
              >
                <Minus size={12} />
              </button>
              <span className="tabular-nums" style={{ fontWeight: 700, minWidth: 20, textAlign: 'center' }}>
                {displayOps}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-icon"
                style={{ width: 24, height: 24 }}
                onClick={() => setOperatorOverride(station.id, Math.min(6, displayOps + 1))}
              >
                <Plus size={12} />
              </button>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
              <span>Cycle Time Override</span>
              <span className="tabular-nums" style={{ fontWeight: 700 }}>
                {formatNumberId(overrideCycle ?? baseCycle, 2)} dtk
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="range"
                min={0.5}
                max={8.0}
                step={0.05}
                value={overrideCycle ?? baseCycle}
                onChange={(e) => setCycleTimeOverride(station.id, Number(e.target.value))}
                style={{ flex: 1 }}
              />
              {overrideCycle !== undefined && (
                <button
                  type="button"
                  className="btn btn-sm btn-icon"
                  style={{ width: 24, height: 24 }}
                  title="Kembalikan ke default"
                  onClick={() => setCycleTimeOverride(station.id, baseCycle)}
                >
                  <RotateCcw size={11} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Parameters & Specs */}
        <div>
          <SectionHeading>Spesifikasi &amp; Parameter Live</SectionHeading>
          <div style={{ fontSize: 11, color: '#475569', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 8px', marginBottom: 6 }}>
            <div>Tipe: <strong>{KIND_LABELS[station.kind]}</strong></div>
            <div>Dimensi: <strong className="tabular-nums">{station.size[0]}×{station.size[1]}×{station.size[2]} m</strong></div>
            {station.batchSize && <div>Batch: <strong className="tabular-nums">{station.batchSize} pcs</strong></div>}
            {station.dwellSec && <div>Dwell: <strong className="tabular-nums">{formatDurationSec(station.dwellSec)}</strong></div>}
            {station.capacityPcs && <div>Kapasitas: <strong className="tabular-nums">{station.capacityPcs} pcs</strong></div>}
            <div>WIP Out: <strong className="tabular-nums">{station.wipLimitOut}</strong></div>
          </div>

          {station.params && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {Object.entries(station.params).map(([key, param]) => {
                const val = rt?.liveParams[key] ?? param.value;
                return (
                  <div
                    key={key}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '4px 7px',
                      borderRadius: 5,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: 11.5,
                    }}
                  >
                    <span style={{ color: '#475569' }}>{param.label}</span>
                    <span className="tabular-nums" style={{ fontWeight: 600, color: '#0f172a' }}>
                      {formatNumberId(val, val % 1 !== 0 ? 1 : 0)} {param.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SOP Ringkas */}
        <div>
          <SectionHeading>SOP Ringkas</SectionHeading>
          <ol style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: '#334155', display: 'flex', flexDirection: 'column', gap: 3 }}>
            {station.sop.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>

        {/* PM & Cleaning */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ padding: '6px 8px', borderRadius: 6, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 11 }}>
            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
              <Wrench size={11} color="#0f4c81" />
              Jadwal PM
            </div>
            <div style={{ color: '#475569' }}>{station.pmSchedule}</div>
          </div>

          <div style={{ padding: '6px 8px', borderRadius: 6, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 11 }}>
            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={11} color="#0f4c81" />
                Sanitasi &amp; Cleaning
              </span>
              {station.cleaningColorCode && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 10,
                    color: '#334155',
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      background: TOOL_COLOR_HEX[station.cleaningColorCode],
                      border: '1px solid rgba(15,23,42,0.25)',
                    }}
                  />
                  {TOOL_COLOR_LABELS_ID[station.cleaningColorCode].split(' — ')[0]}
                </span>
              )}
            </div>
            <div style={{ color: '#475569' }}>{station.cleaningTask}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function SectionHeading({ children }: { children: string }) {
  return (
    <div
      style={{
        fontSize: 10,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        color: '#64748b',
        marginBottom: 4,
      }}
    >
      {children}
    </div>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div
      style={{
        padding: '5px 6px',
        borderRadius: 6,
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 9.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div
        className="tabular-nums"
        style={{ fontSize: 12.5, fontWeight: 700, color: accent ?? '#0f172a', marginTop: 1 }}
      >
        {value}
      </div>
    </div>
  );
}
