import { memo } from 'react';
import {
  Camera,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CAMERA_PRESETS } from '../config/layout';
import { useBakeryStore } from '../store';
import type { SimScenario, SimSpeed } from '../types';

const SPEEDS: SimSpeed[] = [1, 10, 60, 300];

const SCENARIO_OPTIONS: { value: SimScenario; label: string }[] = [
  { value: 'normal', label: 'Normal (Standar)' },
  { value: 'breakdown', label: 'Breakdown Mesin' },
  { value: 'ccp_deviation', label: 'Deviasi CCP' },
  { value: 'demand_plus_20', label: 'Permintaan +20%' },
];

export const SimControls = memo(function SimControls() {
  const running = useBakeryStore((s) => s.running);
  const speed = useBakeryStore((s) => s.speed);
  const scenario = useBakeryStore((s) => s.scenario);
  const activeCameraPreset = useBakeryStore((s) => s.activeCameraPreset);
  const customCameraTarget = useBakeryStore((s) => s.customCameraTarget);
  const walkMode = useBakeryStore((s) => s.walkMode);
  const showcaseMode = useBakeryStore((s) => s.showcaseMode);

  const toggleRunning = useBakeryStore((s) => s.toggleRunning);
  const setSpeed = useBakeryStore((s) => s.setSpeed);
  const setScenario = useBakeryStore((s) => s.setScenario);
  const triggerReset = useBakeryStore((s) => s.triggerReset);
  const setCameraPreset = useBakeryStore((s) => s.setCameraPreset);
  const setWalkMode = useBakeryStore((s) => s.setWalkMode);
  const toggleShowcaseMode = useBakeryStore((s) => s.toggleShowcaseMode);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        maxWidth: 'calc(100vw - 440px)',
        pointerEvents: 'none',
      }}
    >
      {/* Walk Mode hint pill */}
      {walkMode && (
        <div
          className="hud-interactive panel"
          style={{
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(15, 76, 129, 0.94)',
            borderColor: '#0d3f6b',
            color: '#ffffff',
            fontSize: 11.5,
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            whiteSpace: 'nowrap',
          }}
        >
          <Footprints size={13} />
          <span>
            Mode Jalan Aktif — Klik layar untuk kunci kursor · <strong>WASD</strong> bergerak ·{' '}
            <strong>ESC</strong> keluar
          </span>
        </div>
      )}

      {/* Showcase Mode hint pill */}
      {showcaseMode && !walkMode && (
        <div
          className="hud-interactive panel"
          style={{
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(15, 76, 129, 0.94)',
            borderColor: '#0d3f6b',
            color: '#ffffff',
            fontSize: 11.5,
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            whiteSpace: 'nowrap',
          }}
        >
          <Sparkles size={13} />
          <span>
            Tur Sinematik Aktif — Seret kamera atau klik preset untuk berhenti
          </span>
        </div>
      )}

      {/* Main floating control pill */}
      <div
        className="hud-interactive panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 7px',
          borderRadius: 999,
          background: 'rgba(255, 255, 255, 0.92)',
          border: '1px solid #e2e8f0',
          flexWrap: 'nowrap',
          overflowX: 'auto',
          maxWidth: '100%',
        }}
      >
        {/* Play / Pause + Reset */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          <button
            type="button"
            className={`btn btn-sm ${running ? 'btn-primary' : 'btn-success'}`}
            onClick={toggleRunning}
            title="Putar / Jeda Simulasi (Spasi)"
            style={{ borderRadius: 999, padding: '3px 7px', gap: 3, fontSize: 10.5, fontWeight: 600 }}
          >
            {running ? <Pause size={11} /> : <Play size={11} />}
            <span>{running ? 'Jeda' : 'Mulai'}</span>
          </button>

          <button
            type="button"
            className="btn btn-sm btn-icon"
            onClick={triggerReset}
            title="Reset Simulasi"
            style={{ borderRadius: 999, width: 24, height: 24 }}
          >
            <RotateCcw size={11} />
          </button>
        </div>

        <div style={{ width: 1, height: 16, background: '#e2e8f0', flexShrink: 0 }} />

        {/* Speed pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              type="button"
              className={`btn btn-sm tabular-nums ${speed === sp ? 'btn-active' : 'btn-ghost'}`}
              onClick={() => setSpeed(sp)}
              style={{
                borderRadius: 999,
                padding: '3px 4px',
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              ×{sp}
            </button>
          ))}
        </div>

        <div style={{ width: 1, height: 16, background: '#e2e8f0', flexShrink: 0 }} />

        {/* Scenario dropdown */}
        <select
          className="select"
          value={scenario}
          onChange={(e) => setScenario(e.target.value as SimScenario)}
          title="Pilih Skenario Simulasi"
          style={{
            width: 'auto',
            minWidth: 106,
            maxWidth: 136,
            borderRadius: 999,
            padding: '3px 4px',
            fontSize: 10.5,
            fontWeight: 500,
            flexShrink: 0,
          }}
        >
          {SCENARIO_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <div style={{ width: 1, height: 16, background: '#e2e8f0', flexShrink: 0 }} />

        {/* Camera preset pills (includes 'kawasan' right after 'overview') */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
          <Camera size={11} color="#64748b" style={{ marginRight: 1, flexShrink: 0 }} />
          {CAMERA_PRESETS.map((preset) => {
            const isActive =
              !walkMode && !showcaseMode && !customCameraTarget && activeCameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`btn btn-sm ${isActive ? 'btn-active' : 'btn-ghost'}`}
                onClick={() => setCameraPreset(preset.id)}
                title={preset.description}
                style={{
                  borderRadius: 999,
                  padding: '3px 4.5px',
                  fontSize: 10,
                  fontWeight: isActive ? 600 : 500,
                }}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        <div style={{ width: 1, height: 16, background: '#e2e8f0', flexShrink: 0 }} />

        {/* Walk mode & Cinematic Showcase toggles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          <button
            type="button"
            className={`btn btn-sm ${walkMode ? 'btn-primary' : ''}`}
            onClick={() => setWalkMode(!walkMode)}
            title="Masuk / Keluar Mode Jalan (First Person)"
            style={{
              borderRadius: 999,
              padding: '3px 6px',
              gap: 3,
              fontSize: 10,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            <Footprints size={11} />
            <span>Walk</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${showcaseMode ? 'btn-primary' : ''}`}
            onClick={toggleShowcaseMode}
            title="Tur Sinematik — Orbit Otomatis 3D Pabrik"
            style={{
              borderRadius: 999,
              padding: '3px 6px',
              gap: 3,
              fontSize: 10,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            <Sparkles size={11} />
            <span>Tur Sinematik</span>
          </button>
        </div>
      </div>
    </div>
  );
});
