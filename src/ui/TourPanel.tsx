import { ChevronLeft, ChevronRight, Compass, Shield, X } from 'lucide-react';
import { TOUR_STOPS } from '../config/layout';
import { useBakeryStore } from '../store';
import { ZONE_BADGE_LABELS } from './format';

export function TourPanel() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const tourStopIndex = useBakeryStore((s) => s.tourStopIndex);
  const setTourStopIndex = useBakeryStore((s) => s.setTourStopIndex);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const flyToCamera = useBakeryStore((s) => s.flyToCamera);
  const selectStation = useBakeryStore((s) => s.selectStation);
  const setAllLayers = useBakeryStore((s) => s.setAllLayers);

  if (activeModal !== 'tour') return null;

  const total = TOUR_STOPS.length;
  const idx = Math.max(0, Math.min(total - 1, tourStopIndex));
  const stop = TOUR_STOPS[idx];

  const goTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(total - 1, nextIdx));
    const target = TOUR_STOPS[clamped];
    setTourStopIndex(clamped);
    flyToCamera(target.cameraPosition, target.cameraTarget);
    if (target.stationId) {
      selectStation(target.stationId);
    } else {
      selectStation(null);
    }
    // Helpful contextual layer hints per tour stop
    if (clamped === 1) {
      setAllLayers({ personnelFlow: true, zones: true });
    } else if (clamped === 5 || clamped === 7) {
      setAllLayers({ haccpBadges: true, zones: true });
    } else if (clamped === 8) {
      setAllLayers({ airPressure: true, cookedFlow: true });
    } else if (clamped === 10) {
      setAllLayers({ wasteFlow: true, cookedFlow: true });
    }
  };

  return (
    <div
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        bottom: 66,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(560px, calc(100vw - 480px))',
        minWidth: 340,
        background: 'rgba(255, 255, 255, 0.95)',
        border: '1px solid #cbd5e1',
        zIndex: 22,
      }}
    >
      <div className="panel-header" style={{ padding: '8px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Compass size={14} color="#0f4c81" />
          <span>Panduan Tour Pabrik</span>
          <span className="badge badge-info tabular-nums">
            {idx + 1} / {total}
          </span>
          <span className="badge badge-neutral">{ZONE_BADGE_LABELS[stop.zone]}</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          style={{ width: 24, height: 24 }}
          onClick={() => setActiveModal('none')}
          title="Tutup Tour"
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ padding: '10px 12px' }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
          {stop.title}
        </div>
        <p style={{ margin: '0 0 8px', fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
          {stop.narration}
        </p>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 6,
            padding: '6px 9px',
            borderRadius: 6,
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            fontSize: 11.5,
            marginBottom: 10,
          }}
        >
          <Shield size={13} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{stop.gmpHaccpNote}</span>
        </div>

        {/* Navigation footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => goTo(idx - 1)}
            disabled={idx === 0}
          >
            <ChevronLeft size={13} />
            Sebelumnya
          </button>

          <div style={{ display: 'flex', gap: 4 }}>
            {TOUR_STOPS.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goTo(i)}
                title={s.title}
                style={{
                  width: i === idx ? 18 : 7,
                  height: 7,
                  borderRadius: 999,
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  background: i === idx ? '#0f4c81' : i < idx ? '#93c5fd' : '#cbd5e1',
                  transition: 'all 0.16s ease',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => (idx === total - 1 ? setActiveModal('none') : goTo(idx + 1))}
          >
            {idx === total - 1 ? 'Selesai' : 'Lanjut'}
            {idx < total - 1 && <ChevronRight size={13} />}
          </button>
        </div>
      </div>
    </div>
  );
}
