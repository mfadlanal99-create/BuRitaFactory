import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { SHIFT_DEFAULTS, STATE_COLORS, STATE_LABELS_ID, ZONE_COLORS } from '../config/constants';
import { STATIONS } from '../config/stations';
import { useBakeryStore } from '../store';
import { formatNumberId, getStateBadgeClass, ZONE_BADGE_LABELS } from './format';

const TOOLTIP_W = 248;
const TOOLTIP_H = 128;

function applyTooltipPosition(el: HTMLDivElement, clientX: number, clientY: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.min(Math.max(10, clientX + 16), Math.max(10, vw - TOOLTIP_W - 12));
  const top = Math.min(Math.max(10, clientY + 16), Math.max(10, vh - TOOLTIP_H - 12));
  el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  el.style.opacity = '1';
}

export const HoverTooltip = memo(function HoverTooltip() {
  const hoveredStationId = useBakeryStore((s) => s.hoveredStationId);
  const simSnapshot = useBakeryStore((s) => (s.hoveredStationId ? s.simSnapshot : null));
  const activeModal = useBakeryStore((s) => s.activeModal);
  const walkMode = useBakeryStore((s) => s.walkMode);

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  const active = Boolean(hoveredStationId) && !walkMode && activeModal === 'none';

  useLayoutEffect(() => {
    const el = tooltipRef.current;
    if (!active || !el) return;
    if (lastPosRef.current) {
      applyTooltipPosition(el, lastPosRef.current.x, lastPosRef.current.y);
    } else {
      el.style.transform = 'translate3d(-9999px, -9999px, 0)';
      el.style.opacity = '0';
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;

    const onMouseMove = (e: MouseEvent) => {
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      const el = tooltipRef.current;
      if (!el) return;
      applyTooltipPosition(el, e.clientX, e.clientY);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [active]);

  if (!active || !hoveredStationId) return null;

  const station = STATIONS.find((s) => s.id === hoveredStationId);
  if (!station) return null;

  const runtime = simSnapshot?.stations[station.id];
  const state = runtime?.state ?? 'idle';
  const effectiveCycle =
    runtime?.effectiveCycleSec ??
    station.cycleTimeSec ??
    (station.batchSize && station.batchTimeSec ? station.batchTimeSec / station.batchSize : 0);

  const taktSec =
    station.line === 'roti'
      ? (simSnapshot?.kpi.roti.taktSec ?? SHIFT_DEFAULTS.rotiTaktSec)
      : station.line === 'bakpao'
        ? (simSnapshot?.kpi.bakpao.taktSec ?? SHIFT_DEFAULTS.bakpaoTaktSec)
        : null;

  return (
    <div
      ref={tooltipRef}
      className="panel"
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        willChange: 'transform',
        width: TOOLTIP_W,
        padding: '9px 11px',
        background: 'rgba(255, 255, 255, 0.94)',
        border: '1px solid #cbd5e1',
        pointerEvents: 'none',
        zIndex: 35,
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      }}
    >
      {/* Top row: Asset Code + Live State */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f4c81', letterSpacing: '0.02em' }}>
          {station.assetCode} · {station.id}
        </span>
        <span className={`badge ${getStateBadgeClass(state)}`} style={{ fontSize: 10, padding: '1px 6px' }}>
          <span className="dot" style={{ width: 6, height: 6, background: STATE_COLORS[state] }} />
          {STATE_LABELS_ID[state]}
        </span>
      </div>

      {/* Station Name */}
      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
        {station.name}
      </div>

      {/* Zone Pill + Cycle vs Takt */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 1 }}>
        <span
          className="badge badge-neutral"
          style={{ fontSize: 10, padding: '1px 6px', whiteSpace: 'nowrap' }}
        >
          <span
            className="dot"
            style={{ width: 6, height: 6, background: ZONE_COLORS[station.zone] }}
          />
          {ZONE_BADGE_LABELS[station.zone]}
        </span>
        {effectiveCycle > 0 && (
          <span className="tabular-nums" style={{ fontSize: 10.5, color: '#334155', fontWeight: 600 }}>
            CT {formatNumberId(effectiveCycle, 2)}s
            {taktSec ? ` / Takt ${formatNumberId(taktSec, 2)}s` : ''}
          </span>
        )}
      </div>

      {/* Hint */}
      <div
        style={{
          fontSize: 10,
          color: '#64748b',
          borderTop: '1px solid #e2e8f0',
          paddingTop: 4,
          marginTop: 1,
        }}
      >
        Klik untuk detail &amp; override
      </div>
    </div>
  );
});
