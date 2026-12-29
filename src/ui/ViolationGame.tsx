import { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Navigation,
  RotateCcw,
  SearchCheck,
  X,
} from 'lucide-react';
import { FIVE_S_CONFIG } from '../config/fiveS';
import { playSuccessChime, playUiClick } from '../sim/audio';
import { useBakeryStore } from '../store';

export function ViolationGame() {
  const violationGameActive = useBakeryStore((s) => s.violationGameActive);
  const foundViolationIds = useBakeryStore((s) => s.foundViolationIds);
  const soundEnabled = useBakeryStore((s) => s.soundEnabled);
  const setViolationGameActive = useBakeryStore((s) => s.setViolationGameActive);
  const resetViolationGame = useBakeryStore((s) => s.resetViolationGame);
  const flyToCamera = useBakeryStore((s) => s.flyToCamera);

  const [expanded, setExpanded] = useState(false);

  const seeds = FIVE_S_CONFIG.violationSeeds;
  const total = seeds.length;
  const foundCount = foundViolationIds.length;
  const allFound = total > 0 && foundCount >= total;

  const prevAllFoundRef = useRef(allFound);
  useEffect(() => {
    if (allFound && !prevAllFoundRef.current && soundEnabled) {
      playSuccessChime();
    }
    prevAllFoundRef.current = allFound;
  }, [allFound, soundEnabled]);

  if (!violationGameActive) return null;

  const nextUnfound = seeds.find((s) => !foundViolationIds.includes(s.id));

  const handleCameraHint = () => {
    if (!nextUnfound) return;
    if (soundEnabled) playUiClick();
    const [x, y, z] = nextUnfound.position;
    flyToCamera([x + 3.5, y + 4.5, z + 5.5], [x, y, z]);
  };

  return (
    <div
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        top: 72,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(540px, calc(100vw - 560px))',
        minWidth: 320,
        background: allFound ? 'rgba(236, 253, 245, 0.96)' : 'rgba(255, 255, 255, 0.94)',
        border: `1px solid ${allFound ? '#6ee7b7' : '#fbbf24'}`,
        zIndex: 20,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '7px 10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <SearchCheck size={15} color={allFound ? '#047857' : '#b45309'} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
              {allFound
                ? 'Hebat! Semua pelanggaran ditemukan!'
                : 'Mode: Temukan Pelanggaran 5S / GMP'}
            </div>
            <div style={{ fontSize: 10.5, color: '#475569' }}>
              Klik objek bermasalah langsung di dalam pabrik 3D
            </div>
          </div>
          <span
            className={`badge tabular-nums ${allFound ? 'badge-ok' : 'badge-warn'}`}
            style={{ flexShrink: 0 }}
          >
            {foundCount} / {total}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {!allFound && nextUnfound && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleCameraHint}
              title="Arahkan kamera ke pelanggaran berikutnya yang belum ditemukan"
              style={{ padding: '4px 7px', fontSize: 11 }}
            >
              <Navigation size={12} />
              <span>Petunjuk Kamera</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setExpanded((v) => !v)}
            title="Lihat Checklist"
            style={{ padding: '4px 6px' }}
          >
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-icon"
            onClick={resetViolationGame}
            title="Reset Skor Pelanggaran"
            style={{ width: 25, height: 25 }}
          >
            <RotateCcw size={12} />
          </button>
          <button
            type="button"
            className="btn btn-sm btn-icon"
            onClick={() => setViolationGameActive(false)}
            title="Keluar Mode Pelanggaran"
            style={{ width: 25, height: 25 }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {allFound && (
        <div
          style={{
            borderTop: '1px solid #a7f3d0',
            background: '#d1fae5',
            padding: '7px 10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 7,
            color: '#065f46',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <Award size={15} color="#047857" />
          <span>100% — Inspektur GMP &amp; 5S Tersertifikasi!</span>
        </div>
      )}

      {expanded && (
        <div
          style={{
            borderTop: '1px solid #e2e8f0',
            padding: '8px 10px',
            maxHeight: 240,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
          }}
        >
          {seeds.map((seed, idx) => {
            const isFound = foundViolationIds.includes(seed.id);
            return (
              <button
                key={seed.id}
                type="button"
                onClick={() => {
                  const [x, y, z] = seed.position;
                  flyToCamera([x + 3.5, y + 4.5, z + 5.5], [x, y, z]);
                }}
                style={{
                  textAlign: 'left',
                  padding: '6px 8px',
                  borderRadius: 6,
                  border: `1px solid ${isFound ? '#a7f3d0' : '#e2e8f0'}`,
                  background: isFound ? '#ecfdf5' : '#f8fafc',
                  cursor: 'pointer',
                  fontSize: 11.5,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, color: '#0f172a' }}>
                    <CheckCircle2 size={13} color={isFound ? '#10b981' : '#cbd5e1'} />
                    {isFound ? seed.title : `Pelanggaran #${idx + 1} (${seed.pillar})`}
                  </span>
                  <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                    {seed.zone.toUpperCase()}
                  </span>
                </div>
                {isFound && (
                  <div style={{ fontSize: 11, color: '#065f46', marginTop: 3, paddingLeft: 18 }}>
                    <strong>{seed.standardRef}:</strong> {seed.explanation}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
