import { lazy, Suspense, useEffect } from 'react';
import { FactoryScene } from './scene/FactoryScene';
import { useBakeryStore } from './store';
import { HoverTooltip } from './ui/HoverTooltip';
import { KpiBar } from './ui/KpiBar';
import { LayerPanel } from './ui/LayerPanel';
import { Legend } from './ui/Legend';
import { Minimap } from './ui/Minimap';
import { PerfBadge } from './ui/PerfBadge';
import { SimControls } from './ui/SimControls';
import { ViolationGame } from './ui/ViolationGame';

const AboutModal = lazy(() =>
  import('./ui/AboutModal').then((m) => ({ default: m.AboutModal }))
);
const AnalyticsModal = lazy(() =>
  import('./ui/AnalyticsModal').then((m) => ({ default: m.AnalyticsModal }))
);
const Audit5SModal = lazy(() =>
  import('./ui/Audit5SModal').then((m) => ({ default: m.Audit5SModal }))
);
const DeviationsModal = lazy(() =>
  import('./ui/DeviationsModal').then((m) => ({ default: m.DeviationsModal }))
);
const GmpCheckModal = lazy(() =>
  import('./ui/GmpCheckModal').then((m) => ({ default: m.GmpCheckModal }))
);
const HaccpCard = lazy(() =>
  import('./ui/HaccpCard').then((m) => ({ default: m.HaccpCard }))
);
const InfoPanel = lazy(() =>
  import('./ui/InfoPanel').then((m) => ({ default: m.InfoPanel }))
);
const TourPanel = lazy(() =>
  import('./ui/TourPanel').then((m) => ({ default: m.TourPanel }))
);
const TracePanel = lazy(() =>
  import('./ui/TracePanel').then((m) => ({ default: m.TracePanel }))
);
const YamazumiModal = lazy(() =>
  import('./ui/YamazumiModal').then((m) => ({ default: m.YamazumiModal }))
);

function LazyModals() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const selectedHaccpId = useBakeryStore((s) => s.selectedHaccpId);
  const selectedStationId = useBakeryStore((s) => s.selectedStationId);

  return (
    <Suspense fallback={null}>
      {selectedStationId && <InfoPanel />}
      {selectedHaccpId && <HaccpCard />}
      {activeModal === 'tour' && <TourPanel />}
      {activeModal === 'analytics' && <AnalyticsModal />}
      {activeModal === 'yamazumi' && <YamazumiModal />}
      {activeModal === 'deviations' && <DeviationsModal />}
      {activeModal === 'audit5s' && <Audit5SModal />}
      {activeModal === 'trace' && <TracePanel />}
      {activeModal === 'gmpCheck' && <GmpCheckModal />}
      {activeModal === 'about' && <AboutModal />}
    </Suspense>
  );
}

export function App() {
  const toggleRunning = useBakeryStore((s) => s.toggleRunning);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      toggleRunning();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleRunning]);

  return (
    <div className="app-root">
      {/* 3D WebGL viewport */}
      <div className="canvas-layer">
        <FactoryScene />
      </div>

      {/* Non-blocking HUD overlay */}
      <div className="hud-layer">
        <KpiBar />
        <LayerPanel />
        <ViolationGame />
        <Legend />
        <PerfBadge />
        <SimControls />
        <Minimap />
        <HoverTooltip />

        {/* Lazy-loaded drawers & modals */}
        <LazyModals />
      </div>
    </div>
  );
}

export default App;
