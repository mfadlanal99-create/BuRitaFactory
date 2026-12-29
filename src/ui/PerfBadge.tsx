import { memo } from 'react';
import { Moon, Sun, Sunset } from 'lucide-react';
import { usePerfStore } from '../perfStore';
import type { LightingMode } from '../perfStore';

const LIGHTING_OPTIONS: {
  value: LightingMode;
  label: string;
  title: string;
  activeBg: string;
}[] = [
  {
    value: 'day',
    label: 'Siang',
    title: 'Pencahayaan Siang — terang alami',
    activeBg: '#d97706',
  },
  {
    value: 'dusk',
    label: 'Senja',
    title: 'Pencahayaan Senja — hangat keemasan',
    activeBg: '#b45309',
  },
  {
    value: 'night',
    label: 'Malam',
    title: 'Pencahayaan Malam — shift malam & lampu pabrik',
    activeBg: '#1e293b',
  },
];

function LightingIcon({ mode }: { mode: LightingMode }) {
  if (mode === 'day') return <Sun size={10} strokeWidth={2.2} />;
  if (mode === 'dusk') return <Sunset size={10} strokeWidth={2.2} />;
  return <Moon size={10} strokeWidth={2.2} />;
}

export const PerfBadge = memo(function PerfBadge() {
  const lightingMode = usePerfStore((s) => s.lightingMode);
  const setLightingMode = usePerfStore((s) => s.setLightingMode);
  const perfStats = usePerfStore((s) => s.perfStats);

  const fps = Math.round(perfStats.fps);
  const dotColor = fps >= 50 ? '#10b981' : fps >= 30 ? '#f59e0b' : '#ef4444';
  const statsTooltip = `FPS: ${fps} · DC: ${perfStats.calls} · Tri: ${perfStats.triangles.toLocaleString('id-ID')}`;

  return (
    <div
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        bottom: 196,
        right: 10,
        zIndex: 14,
        width: 204,
        height: 58,
        padding: '5px 7px',
        borderRadius: 12,
        background: 'rgba(255, 255, 255, 0.90)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 4,
        boxSizing: 'border-box',
      }}
    >
      {/* Row 1: Live FPS indicator & static Mode Ringan badge */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <div
          title={statsTooltip}
          aria-label={statsTooltip}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            paddingLeft: 2,
            paddingRight: 2,
            cursor: 'default',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 999,
              background: dotColor,
              boxShadow: `0 0 0 2px ${dotColor}26`,
              flexShrink: 0,
            }}
          />
          <span
            className="tabular-nums"
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: '#0f172a',
              letterSpacing: '-0.01em',
            }}
          >
            {fps} FPS
          </span>
        </div>

        <span
          title="Mode Ringan — hemat GPU untuk performa optimal"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '2px 8px',
            borderRadius: 999,
            background: '#0f4c81',
            color: '#ffffff',
            fontSize: 9.5,
            lineHeight: 1.2,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            cursor: 'default',
          }}
        >
          Mode Ringan
        </span>
      </div>

      {/* Row 2: Compact 3-mode lighting switcher (Siang | Senja | Malam) */}
      <div
        role="group"
        aria-label="Mode Pencahayaan"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 2,
          padding: 2,
          borderRadius: 999,
          background: '#f1f5f9',
        }}
      >
        {LIGHTING_OPTIONS.map((opt) => {
          const isActive = lightingMode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              title={opt.title}
              aria-pressed={isActive}
              onClick={() => setLightingMode(opt.value)}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '2px 4px',
                fontSize: 9.5,
                lineHeight: 1.2,
                fontWeight: isActive ? 700 : 500,
                background: isActive ? opt.activeBg : 'transparent',
                color: isActive ? '#ffffff' : '#475569',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                transition: 'background-color 0.12s ease, color 0.12s ease',
              }}
            >
              <LightingIcon mode={opt.value} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
